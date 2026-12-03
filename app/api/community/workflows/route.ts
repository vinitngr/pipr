import { NextResponse, type NextRequest } from "next/server";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { getDb, communityConfigured } from "@/lib/server/db";
import { getSessionUser } from "@/lib/server/session";
import { communityLimits } from "@/lib/server/limits";
import { parseGraph, parsePublishMeta } from "@/lib/server/validate";
import {
  blockedResponse,
  getUserRow,
  recentEventCount,
  recordEvent,
  shapeWorkflow,
} from "@/lib/server/community";
import { COMMUNITY_CATEGORIES } from "@/lib/server/limits";
import { likes, workflows, users } from "@/lib/server/schema";

const NOT_CONFIGURED = NextResponse.json(
  {
    error:
      "Community is not set up on this instance. Add DATABASE_URL to .env and run `bunx drizzle-kit push`.",
    configured: false,
  },
  { status: 503 }
);

/**
 * GET /api/community/workflows
 *   ?q=…&category=…&sort=new|top   → public workflows
 *   ?mine=1                        → the signed-in user's workflows (public + private)
 */
export async function GET(request: NextRequest) {
  if (!communityConfigured()) return NOT_CONFIGURED;
  const db = getDb() as NonNullable<ReturnType<typeof getDb>>;
  const user = await getSessionUser();
  const params = request.nextUrl.searchParams;

  if (params.get("mine") === "1") {
    if (!user) {
      return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    }
    const rows = await db
      .select({ w: workflows, u: { login: users.login, name: users.name, avatarUrl: users.avatarUrl } })
      .from(workflows)
      .innerJoin(users, eq(users.id, workflows.userId))
      .where(eq(workflows.userId, user.id))
      .orderBy(desc(workflows.updatedAt))
      .limit(200);
    const liked = new Set(
      (
        await db
          .select({ id: likes.workflowId })
          .from(likes)
          .where(eq(likes.userId, user.id))
      ).map((r) => r.id)
    );
    return NextResponse.json({
      workflows: rows.map((r) => shapeWorkflow(r.w, r.u, liked.has(r.w.id))),
    });
  }

  const conditions = [eq(workflows.isPublic, true)];
  const q = (params.get("q") ?? "").trim().slice(0, 120);
  if (q) {
    const pattern = `%${q.replace(/[%_]/g, "")}%`;
    conditions.push(
      sql`(${workflows.title} ILIKE ${pattern} OR ${workflows.description} ILIKE ${pattern} OR ${workflows.tags}::text ILIKE ${pattern})`
    );
  }
  const category = (params.get("category") ?? "").toLowerCase();
  if ((COMMUNITY_CATEGORIES as readonly string[]).includes(category)) {
    conditions.push(eq(workflows.category, category));
  }
  const sort = params.get("sort") === "top" ? "top" : "new";
  const rows = await db
    .select({ w: workflows, u: { login: users.login, name: users.name, avatarUrl: users.avatarUrl } })
    .from(workflows)
    .innerJoin(users, eq(users.id, workflows.userId))
    .where(and(...conditions))
    .orderBy(...(sort === "top" ? [desc(workflows.likes), desc(workflows.createdAt)] : [desc(workflows.createdAt)]))
    .limit(60);

  let liked = new Set<string>();
  if (user) {
    liked = new Set(
      (
        await db
          .select({ id: likes.workflowId })
          .from(likes)
          .where(eq(likes.userId, user.id))
      ).map((r) => r.id)
    );
  }

  return NextResponse.json({
    workflows: rows.map((r) => shapeWorkflow(r.w, r.u, liked.has(r.w.id))),
  });
}

/**
 * POST /api/community/workflows — publish (create) or update an existing
 * snapshot. Body: { title, description, category, tags, coverUrl, visibility,
 * workflow: { nodes, edges }, serverId?, forkedFrom? }
 */
export async function POST(request: NextRequest) {
  if (!communityConfigured()) return NOT_CONFIGURED;
  const db = getDb() as NonNullable<ReturnType<typeof getDb>>;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to publish" }, { status: 401 });
  }

  const account = await getUserRow(db, user.id);
  if (account?.blockedAt) return blockedResponse();

  const publishes = await recentEventCount(db, user.id, "publish");
  if (publishes >= communityLimits.maxPublishPerDay) {
    return NextResponse.json(
      { error: `Publish limit reached (${communityLimits.maxPublishPerDay} per day). Try again tomorrow.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const meta = parsePublishMeta(body);
  if (!meta.ok) {
    return NextResponse.json({ error: meta.error }, { status: 400 });
  }
  const graph = parseGraph((body as Record<string, unknown>)?.workflow);
  if (!graph.ok) {
    return NextResponse.json({ error: graph.error }, { status: 400 });
  }
  const sizeBytes = Buffer.byteLength(JSON.stringify(graph.value));
  if (sizeBytes > communityLimits.maxWorkflowKb * 1024) {
    return NextResponse.json(
      { error: `Workflow is too large (max ${communityLimits.maxWorkflowKb} KB)` },
      { status: 413 }
    );
  }

  const raw = body as Record<string, unknown>;
  const serverId = typeof raw.serverId === "string" ? raw.serverId : null;
  const forkedFrom =
    typeof raw.forkedFrom === "string" && raw.forkedFrom.length <= 64
      ? raw.forkedFrom
      : null;

  const values = {
    title: meta.value.title,
    description: meta.value.description,
    docs: meta.value.docs,
    category: meta.value.category,
    tags: meta.value.tags,
    coverUrl: meta.value.coverUrl,
    data: graph.value,
    sizeBytes,
    nodeCount: graph.value.nodes.length,
    isPublic: meta.value.visibility === "public",
    forkedFromId: forkedFrom,
  };

  // Update an existing snapshot when serverId belongs to this user…
  if (serverId) {
    const [existing] = await db
      .select({ id: workflows.id, userId: workflows.userId })
      .from(workflows)
      .where(eq(workflows.id, serverId))
      .limit(1);
    if (existing && existing.userId === user.id) {
      const [row] = await db
        .update(workflows)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(workflows.id, serverId))
        .returning();
      await recordEvent(db, user.id, "publish");
      return NextResponse.json({ workflow: shapeWorkflow(row, null, false) });
    }
  }

  // …otherwise create one, respecting the per-account cap.
  const [usage] = await db
    .select({ n: count() })
    .from(workflows)
    .where(eq(workflows.userId, user.id));
  if (Number(usage?.n ?? 0) >= communityLimits.maxWorkflowsPerUser) {
    return NextResponse.json(
      {
        error: `Workflow limit reached (${communityLimits.maxWorkflowsPerUser}). Delete an older one from your profile first.`,
      },
      { status: 403 }
    );
  }

  const [row] = await db
    .insert(workflows)
    .values({ ...values, userId: user.id })
    .returning();
  await recordEvent(db, user.id, "publish");
  return NextResponse.json({
    workflow: shapeWorkflow(row, { login: user.login, name: null, avatarUrl: null }, false),
  });
}
