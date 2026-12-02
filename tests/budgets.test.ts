import { describe, expect, it } from "vitest";
import { BUDGETS, judgeLatency, median } from "@/lib/budgets";

describe("median", () => {
  it("handles odd and even counts", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
  it("rejects an empty list", () => {
    expect(() => median([])).toThrow();
  });
});

describe("judgeLatency", () => {
  it("ignores the first sample, which includes connecting", () => {
    const r = judgeLatency([400, 10, 12, 11]);
    expect(r.firstMs).toBe(400);
    expect(r.medianMs).toBe(11);
    expect(r.withinBudget).toBe(true);
  });
  it("fails when warm queries are over budget", () => {
    const r = judgeLatency([400, 320, 310, 350]);
    expect(r.withinBudget).toBe(false);
    expect(r.budgetMs).toBe(BUDGETS.queryMs);
  });
  it("treats exactly the budget as a failure", () => {
    expect(judgeLatency([1, 50, 50]).withinBudget).toBe(false);
  });
});
