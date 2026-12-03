import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, communityConfigured } from "@/lib/server/db";
import { getSessionUser } from "@/lib/server/session";
import { communityLimits } from "@/lib/server/limits";
import { parseGraph, parsePublishMeta } from "@/lib/server/validate";
import {
  blockedResponse,
  getUserRow,
  maybeBlock,
  recentEventCount,
  recordEvent,
  shapeWorkflow,
} from "@/lib/server/community";
import { likes, workflows, users } from "@/lib/server/schema";


const NOT_CONFIGURED = NextResponse.json(
  { error: "Community is not set up on this instance.", configured: false },
  { status: 503 }
);

/** GET — one workflow (public, or private when owned by the caller). */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!communityConfigured()) return NOT_CONFIGURED;
  const db = getDb() as NonNullable<ReturnType<typeof getDb>>;
  const { id } = await context.params;
  const user = await getSessionUser();

  const [row] = await db
    .select({ w: workflows, u: { login: users.login, name: users.name, avatarUrl: users.avatarUrl } })
    .from(workflows)
    .innerJoin(users, eq(users.id, workflows.userId))
    .where(eq(workflows.id, id))
    .limit(1);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const isOwner = user?.id === row.w.userId;
  if (!row.w.isPublic && !isOwner) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const likedByMe = user
    ? (
        await db
          .select({ id: likes.workflowId })
          .from(likes)
          .where(eq(likes.userId, user.id))
      ).some((l) => l.id === row.w.id)
    : false;

  return NextResponse.json({
    workflow: shapeWorkflow(row.w, row.u, likedByMe, true),
    isOwner,
  });
}

/** PATCH — owner updates metadata, visibility, and optionally the graph. */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!communityConfigured()) return NOT_CONFIGURED;
  const db = getDb() as NonNullable<ReturnType<typeof getDb>>;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const account = await getUserRow(db, user.id);
  if (account?.blockedAt) return blockedResponse();

  const { id } = await context.params;
  const [existing] = await db
    .select()
    .from(workflows)
    .where(eq(workflows.id, id))
    .limit(1);
  if (!existing || existing.userId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const publishes = await recentEventCount(db, user.id, "publish");
  if (publishes >= communityLimits.maxPublishPerDay) {
    return NextResponse.json(
      { error: `Update limit reached (${communityLimits.maxPublishPerDay} per day).` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const raw = body as Record<string, unknown>;

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (
    raw.title !== undefined ||
    raw.description !== undefined ||
    raw.docs !== undefined ||
    raw.tags !== undefined ||
    raw.category !== undefined ||
    raw.coverUrl !== undefined ||
    raw.visibility !== undefined
  ) {
    // Partial meta updates reuse the same validators by merging with current values.
    const merged = parsePublishMeta({
      title: raw.title ?? existing.title,
      description: raw.description ?? existing.description,
      docs: raw.docs ?? existing.docs,
      category: raw.category ?? existing.category,
      tags: raw.tags ?? existing.tags,
      coverUrl: raw.coverUrl ?? existing.coverUrl ?? "",
      visibility: raw.visibility ?? (existing.isPublic ? "public" : "private"),
    });
    if (!merged.ok) return NextResponse.json({ error: merged.error }, { status: 400 });
    Object.assign(patch, {
      title: merged.value.title,
      description: merged.value.description,
      docs: merged.value.docs,
      category: merged.value.category,
      tags: merged.value.tags,
      coverUrl: merged.value.coverUrl,
      isPublic: merged.value.visibility === "public",
    });
  }

  if (raw.workflow !== undefined) {
    const graph = parseGraph(raw.workflow);
    if (!graph.ok) return NextResponse.json({ error: graph.error }, { status: 400 });
    const sizeBytes = Buffer.byteLength(JSON.stringify(graph.value));
    if (sizeBytes > communityLimits.maxWorkflowKb * 1024) {
      return NextResponse.json(
        { error: `Workflow is too large (max ${communityLimits.maxWorkflowKb} KB)` },
        { status: 413 }
      );
    }
    Object.assign(patch, {
      data: graph.value,
      sizeBytes,
      nodeCount: graph.value.nodes.length,
    });
  }

  const [row] = await db
    .update(workflows)
    .set(patch)
    .where(eq(workflows.id, id))
    .returning();
  await recordEvent(db, user.id, "publish");
  return NextResponse.json({ workflow: shapeWorkflow(row, null, false) });
}

/** DELETE — owner removes the snapshot. Churn is tracked and can block. */
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!communityConfigured()) return NOT_CONFIGURED;
  const db = getDb() as NonNullable<ReturnType<typeof getDb>>;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const account = await getUserRow(db, user.id);
  if (account?.blockedAt) return blockedResponse();

  const { id } = await context.params;
  const [existing] = await db
    .select({ id: workflows.id, userId: workflows.userId })
    .from(workflows)
    .where(eq(workflows.id, id))
    .limit(1);
  if (!existing || existing.userId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const deletes = await recentEventCount(db, user.id, "delete");
  if (deletes >= communityLimits.maxDeletePerDay) {
    // Persistent churn escalates to a full block instead of another 429.
    if (await maybeBlock(db, user.id)) return blockedResponse();
    return NextResponse.json(
      { error: `Delete limit reached (${communityLimits.maxDeletePerDay} per day). Try again tomorrow.` },
      { status: 429 }
    );
  }

  await db.delete(workflows).where(eq(workflows.id, id));
  await recordEvent(db, user.id, "delete");
  const blocked = await maybeBlock(db, user.id);
  return NextResponse.json({ ok: true, blocked });
}
