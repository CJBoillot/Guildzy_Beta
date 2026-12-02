import { connection } from "next/server";
import { getSql } from "@/db/client";
import { judgeLatency } from "@/lib/budgets";
import { serverTiming, timed, withQueryStats } from "@/lib/query-stats";

const SAMPLES = 6;

/**
 * The Phase 0 latency gate: run one trivial query several times from the
 * deployed app and report how long each took. No data is read.
 */
export async function GET() {
  await connection();
  const region = process.env.VERCEL_REGION ?? "local";
  const sql = getSql();

  if (!sql) {
    return Response.json(
      { ok: false, database: "not configured", region },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const { result: samplesMs, stats } = await withQueryStats(async () => {
      const samples: number[] = [];
      for (let i = 0; i < SAMPLES; i++) {
        const start = performance.now();
        await timed(() => sql`select 1`);
        samples.push(Math.round((performance.now() - start) * 10) / 10);
      }
      return samples;
    });
    const latency = judgeLatency(samplesMs);
    const migrations = await countMigrations(sql);
    return Response.json(
      {
        ok: latency.withinBudget,
        database: "connected",
        region,
        migrations,
        latency,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "Server-Timing": serverTiming(stats),
        },
      },
    );
  } catch (error) {
    // Never echo or log the error itself: it can carry the connection string.
    // A short code (for example 28P01 for a wrong password) is safe.
    const reason = safeErrorCode(error);
    console.error(`health: database unreachable (${reason})`);
    return Response.json(
      { ok: false, database: "unreachable", reason, region },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

/** How many migrations this schema has applied; null before the first run. */
async function countMigrations(
  sql: NonNullable<ReturnType<typeof getSql>>,
): Promise<number | null> {
  try {
    const rows = await sql`select count(*)::int as n from _migrations`;
    return rows[0].n as number;
  } catch {
    return null;
  }
}

function safeErrorCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && /^[A-Za-z0-9_]{2,40}$/.test(code)
    ? code
    : "unknown";
}
