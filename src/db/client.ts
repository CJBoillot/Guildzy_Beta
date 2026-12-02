import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

type Sql = ReturnType<typeof postgres>;

// Reuse one client per server instance (and across hot reloads in dev).
const globalForDb = globalThis as unknown as { __guildzySql?: Sql };

export function getSql(): Sql | null {
  if (!env.DATABASE_URL) return null;
  globalForDb.__guildzySql ??= postgres(env.DATABASE_URL, {
    // Supabase's transaction pooler does not support prepared statements.
    prepare: false,
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    // Only sent for non-default schemas: connection poolers can refuse
    // start-up parameters they do not know.
    ...(env.DATABASE_SCHEMA === "public"
      ? {}
      : { connection: { search_path: env.DATABASE_SCHEMA } }),
  });
  return globalForDb.__guildzySql;
}

export function getDb() {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL is not set");
  return drizzle(sql, { schema });
}
