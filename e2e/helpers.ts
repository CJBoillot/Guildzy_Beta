import type { BrowserContext } from "@playwright/test";

// Only the development server honours this cookie; see src/lib/auth.ts.
export async function signInForTest(
  context: BrowserContext,
  who: "member" | "new" | "other",
) {
  await context.addCookies([
    { name: "e2e-viewer", value: who, url: "http://localhost:3210" },
  ]);
}
