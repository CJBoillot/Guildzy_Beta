/**
 * Apply pending migrations. Run by the pipeline before a deploy goes live;
 * never by hand against production.
 *
 *   DATABASE_URL=... DATABASE_SCHEMA=public npx tsx scripts/migrate.mts
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
const schema = process.env.DATABASE_SCHEMA || "public";

if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
if (!/^[a-z_][a-z0-9_]*$/.test(schema)) {
  console.error("DATABASE_SCHEMA must be a plain lowercase name");
  process.exit(1);
}

const sql = postgres(url, {
  prepare: false,
  max: 1,
  // Poolers can refuse start-up parameters they do not know, so the search
  // path is only sent for non-default schemas.
  ...(schema === "public" ? {} : { connection: { search_path: schema } }),
  onnotice: () => {},
});

try {
  await sql.unsafe(`create schema if not exists "${schema}"`);
  // Each schema keeps its own record of applied migrations.
  await migrate(drizzle(sql), {
    migrationsFolder: "./drizzle",
    migrationsSchema: schema,
    migrationsTable: "_migrations",
  });
  // Row-level security on every table, including the migration record.
  await sql.unsafe(
    `alter table "${schema}"."_migrations" enable row level security`,
  );
  console.log(`Migrations applied to schema "${schema}".`);
} catch {
  console.error(`Migration failed on schema "${schema}".`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
