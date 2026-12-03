import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/** Community accounts — one row per GitHub identity. */
export const users = pgTable("users", {
  /** GitHub numeric user id, as text. */
  id: text("id").primaryKey(),
  login: text("login").notNull(),
  name: text("name"),
  avatarUrl: text("avatar_url"),
  /** Set when abuse limits are tripped; blocks publishing until cleared. */
  blockedAt: timestamp("blocked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Published workflow snapshots (public or private). */
export const workflows = pgTable(
  "workflows",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    /** Optional long-form markdown rendered on the detail page. */
    docs: text("docs").notNull().default(""),
    category: text("category").notNull().default("other"),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    coverUrl: text("cover_url"),
    /** The runnable graph: { nodes, edges }. */
    data: jsonb("data").$type<unknown>().notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    nodeCount: integer("node_count").notNull().default(0),
    isPublic: boolean("is_public").notNull().default(true),
    likes: integer("likes").notNull().default(0),
    /** Community id this workflow was forked from, if any. */
    forkedFromId: text("forked_from_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("workflows_user_idx").on(t.userId),
    index("workflows_public_idx").on(t.isPublic),
    index("workflows_likes_idx").on(t.likes),
  ]
);

/** One row per (user, workflow) like — the uniqueness is the toggle. */
export const likes = pgTable(
  "likes",
  {
    workflowId: uuid("workflow_id")
      .notNull()
      .references(() => workflows.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.workflowId, t.userId] })]
);

/** Per-user action trail — powers the publish/delete rate limits. */
export const userEvents = pgTable(
  "user_events",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    /** "publish" | "delete" */
    kind: text("kind").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("user_events_idx").on(t.userId, t.kind, t.createdAt)]
);
