import type { Instrumentation } from "next";

/**
 * Every server error is written to the logs as one line with where it
 * happened. The message is not logged for database errors, which can carry
 * connection details. An error tracker can be attached here later.
 */
export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context,
) => {
  const e = err as { name?: string; digest?: string; code?: string } | null;
  console.error(
    JSON.stringify({
      level: "error",
      at: new Date().toISOString(),
      path: request.path,
      method: request.method,
      route: context.routePath,
      kind: context.routeType,
      name: e?.name ?? "Error",
      code: typeof e?.code === "string" ? e.code : undefined,
      digest: e?.digest,
    }),
  );
};
