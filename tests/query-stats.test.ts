import { describe, expect, it } from "vitest";
import { serverTiming, timed, withQueryStats } from "@/lib/query-stats";

describe("query stats", () => {
  it("counts queries inside a request", async () => {
    const { result, stats } = await withQueryStats(async () => {
      await timed(async () => 1);
      await timed(async () => 2);
      return "done";
    });
    expect(result).toBe("done");
    expect(stats.count).toBe(2);
    expect(stats.dbMs).toBeGreaterThanOrEqual(0);
  });
  it("keeps concurrent requests separate", async () => {
    const [a, b] = await Promise.all([
      withQueryStats(async () => {
        await timed(async () => 1);
      }),
      withQueryStats(async () => {
        await timed(async () => 1);
        await timed(async () => 1);
      }),
    ]);
    expect(a.stats.count).toBe(1);
    expect(b.stats.count).toBe(2);
  });
  it("still counts a query that throws", async () => {
    const { stats } = await withQueryStats(async () => {
      await timed(async () => {
        throw new Error("x");
      }).catch(() => {});
    });
    expect(stats.count).toBe(1);
  });
  it("does nothing outside a request", async () => {
    await expect(timed(async () => 5)).resolves.toBe(5);
  });
  it("formats the Server-Timing header", () => {
    expect(serverTiming({ count: 2, dbMs: 12.34 })).toBe(
      'db;dur=12.3;desc="2 queries"',
    );
  });
});
