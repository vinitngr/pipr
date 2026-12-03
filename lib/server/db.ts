import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

let client: postgres.Sql | null = null;
let db: PostgresJsDatabase<typeof schema> | null = null;

/** True when DATABASE_URL is present — community features are optional. */
export function communityConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/** Lazy singleton. Returns null when the database is not configured. */
export function getDb(): PostgresJsDatabase<typeof schema> | null {
  if (!communityConfigured()) return null;
  if (!db) {
    client = postgres(process.env.DATABASE_URL as string, {
      max: 5,
      idle_timeout: 20,
    });
    db = drizzle(client, { schema });
  }
  return db;
}

export type Db = NonNullable<ReturnType<typeof getDb>>;
