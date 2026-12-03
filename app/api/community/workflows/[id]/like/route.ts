import { NextResponse, type NextRequest } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { getDb, communityConfigured } from "@/lib/server/db";
import { getSessionUser } from "@/lib/server/session";
import {
  blockedResponse,
  getUserRow,
} from "@/lib/server/community";
import { likes, workflows } from "@/lib/server/schema";


/** POST — toggle the caller's like on a public workflow. */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!communityConfigured()) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const db = getDb() as NonNullable<ReturnType<typeof getDb>>;
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const account = await getUserRow(db, user.id);
  if (account?.blockedAt) return blockedResponse();

  const { id } = await context.params;
  const [workflow] = await db
    .select({ id: workflows.id, isPublic: workflows.isPublic, userId: workflows.userId })
    .from(workflows)
    .where(eq(workflows.id, id))
    .limit(1);
  if (!workflow || (!workflow.isPublic && workflow.userId !== user.id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [existing] = await db
    .select()
    .from(likes)
    .where(and(eq(likes.workflowId, id), eq(likes.userId, user.id)))
    .limit(1);

  if (existing) {
    await db
      .delete(likes)
      .where(and(eq(likes.workflowId, id), eq(likes.userId, user.id)));
  } else {
    await db.insert(likes).values({ workflowId: id, userId: user.id });
  }

  const [tally] = await db
    .select({ n: count() })
    .from(likes)
    .where(eq(likes.workflowId, id));
  const likesTotal = Number(tally?.n ?? 0);
  await db.update(workflows).set({ likes: likesTotal }).where(eq(workflows.id, id));

  return NextResponse.json({ liked: !existing, likes: likesTotal });
}
