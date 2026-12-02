import { AsyncLocalStorage } from "node:async_hooks";

export type QueryStats = { count: number; dbMs: number };

const storage = new AsyncLocalStorage<QueryStats>();

/** Run `fn` with a fresh counter and return its result with the stats. */
export async function withQueryStats<T>(
  fn: () => Promise<T>,
): Promise<{ result: T; stats: QueryStats }> {
  const stats: QueryStats = { count: 0, dbMs: 0 };
  const result = await storage.run(stats, fn);
  return { result, stats };
}

/** Time one database call and add it to the current request's counter. */
export async function timed<T>(fn: () => Promise<T>): Promise<T> {
  const start = performance.now();
  try {
    return await fn();
  } finally {
    const stats = storage.getStore();
    if (stats) {
      stats.count += 1;
      stats.dbMs += performance.now() - start;
    }
  }
}

/** Value for the Server-Timing header, readable in the browser's network tab. */
export function serverTiming(stats: QueryStats): string {
  return `db;dur=${stats.dbMs.toFixed(1)};desc="${stats.count} queries"`;
}
