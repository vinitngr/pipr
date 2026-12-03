import { NextResponse } from "next/server";
import { and, count, eq, gt, lt } from "drizzle-orm";
import type { Db } from "./db";
import { communityLimits } from "./limits";
import { userEvents, users } from "./schema";
import type { SessionUser } from "./session";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function getUserRow(db: Db, id: string) {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return row ?? null;
}

export function blockedResponse() {
  return NextResponse.json(
    {
      error:
        "This account is blocked from publishing. Contact the instance owner to unblock.",
    },
    { status: 403 }
  );
}

/** Count of `kind` events for the user within the last N days. */
export async function eventsInWindow(
  db: Db,
  userId: string,
  kind: "publish" | "delete",
  days: number
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(userEvents)
    .where(
      and(
        eq(userEvents.userId, userId),
        eq(userEvents.kind, kind),
        gt(userEvents.createdAt, new Date(Date.now() - days * DAY_MS))
      )
    );
  return Number(row?.n ?? 0);
}

/** Count of `kind` events for the user in the last 24h. */
export async function recentEventCount(
  db: Db,
  userId: string,
  kind: "publish" | "delete"
): Promise<number> {
  return eventsInWindow(db, userId, kind, 1);
}

export async function recordEvent(db: Db, userId: string, kind: "publish" | "delete") {
  await db.insert(userEvents).values({ userId, kind });
  // Opportunistic pruning: keep the trail small (limits look back ≤ 7 days).
  await db
    .delete(userEvents)
    .where(
      and(
        eq(userEvents.userId, userId),
        lt(userEvents.createdAt, new Date(Date.now() - 7 * DAY_MS))
      )
    );
}

/**
 * Persistent churn (deletes over a rolling 7-day window) escalates to a
 * permanent block — the daily cap only throttles, this one locks the account.
 */
export async function maybeBlock(db: Db, userId: string) {
  const weekly = await eventsInWindow(db, userId, "delete", 7);
  if (weekly > communityLimits.blockDeletesPerWeek) {
    await db
      .update(users)
      .set({ blockedAt: new Date() })
      .where(eq(users.id, userId));
    return true;
  }
  return false;
}

type WorkflowRow = typeof import("./schema").workflows.$inferSelect;

/** Uniform JSON shape for community workflow items. */
export function shapeWorkflow(
  row: WorkflowRow,
  author: { login: string; name: string | null; avatarUrl: string | null } | null,
  likedByMe: boolean,
  withData = false
) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    docs: row.docs ?? "",
    category: row.category,
    tags: row.tags ?? [],
    coverUrl: row.coverUrl,
    likes: row.likes,
    likedByMe,
    nodeCount: row.nodeCount,
    sizeBytes: row.sizeBytes,
    forkedFromId: row.forkedFromId,
    isPublic: row.isPublic,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    author: author
      ? { login: author.login, name: author.name ?? "", avatar: author.avatarUrl ?? "" }
      : null,
    ...(withData ? { data: row.data } : {}),
  };
}
