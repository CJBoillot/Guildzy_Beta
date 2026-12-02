// Speed budgets from the rebuild plan. A change that breaks one does not ship.
export const BUDGETS = {
  /** One database query from the deployed app, in milliseconds. */
  queryMs: 50,
  /** Database queries allowed for one page render. */
  queriesPerPage: 3,
  /** Typical server time for a page, in milliseconds. */
  pageServerMs: 300,
} as const;

export function median(values: number[]): number {
  if (values.length === 0) throw new Error("median of an empty list");
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export type LatencyResult = {
  samplesMs: number[];
  firstMs: number;
  medianMs: number;
  budgetMs: number;
  withinBudget: boolean;
};

/**
 * The first sample includes opening the connection, so it is reported
 * separately and left out of the median the gate is judged on.
 */
export function judgeLatency(samplesMs: number[]): LatencyResult {
  if (samplesMs.length < 2) throw new Error("need at least two samples");
  const [firstMs, ...warm] = samplesMs;
  const medianMs = median(warm);
  return {
    samplesMs,
    firstMs,
    medianMs,
    budgetMs: BUDGETS.queryMs,
    withinBudget: medianMs < BUDGETS.queryMs,
  };
}
