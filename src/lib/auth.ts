import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSql } from "@/db/client";
import { findAccount, type Account } from "@/lib/accounts";
import { timed } from "@/lib/query-stats";
import { getSupabase } from "@/lib/supabase/server";

/**
 * The signed-in player, or null. The session token is verified on the server
 * and the role comes from the players table, never from the browser.
 * Cached for the length of one request.
 */
export const getViewer = cache(async (): Promise<Account | null> => {
  // Who is signed in is only known per request; never bake it into a build.
  await connection();
  const sql = getSql();
  if (!sql) return null;

  const testId = await devTestViewerId();
  if (testId) return seen(sql, await timed(() => findAccount(sql, testId)));

  const supabase = await getSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  return seen(sql, await timed(() => findAccount(sql, userId)));
});

/**
 * Keeps "online" and "last seen" roughly current. It rides along on ordinary
 * page loads and writes at most once every few minutes per player.
 */
async function seen(
  sql: NonNullable<ReturnType<typeof getSql>>,
  account: Account | null,
): Promise<Account | null> {
  if (account?.staleSeen) {
    await sql`update players set last_seen_at = now() where id = ${account.id}`.catch(
      () => {},
    );
  }
  return account;
}

/** Signed in, at any stage of joining. */
export async function requireViewer(): Promise<Account> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  return viewer;
}

/** Signed in and finished Tier 1. Anyone else is sent to finish joining. */
export async function requireMember(): Promise<
  Account & { displayName: string; handle: string }
> {
  const viewer = await requireViewer();
  if (!viewer.joined || !viewer.displayName || !viewer.handle)
    redirect("/join");
  return viewer as Account & { displayName: string; handle: string };
}

/** Fixed ids for the test accounts the browser tests seed. */
export const E2E_VIEWERS = {
  member: "00000000-0000-4000-8000-000000000001",
  new: "00000000-0000-4000-8000-000000000002",
  other: "00000000-0000-4000-8000-000000000003",
} as const;

/**
 * Browser tests need signed-in pages without a real Google account. This is
 * honoured only by the development server: production builds replace
 * NODE_ENV at build time, so this branch is removed from them entirely.
 */
async function devTestViewerId(): Promise<string | null> {
  if (process.env.NODE_ENV === "production") return null;
  if (!process.env.E2E_VIEWER_EMAIL) return null;
  // The test opts in per request, so signed-out pages can be tested too.
  const who = (await cookies()).get("e2e-viewer")?.value;
  if (who === "member" || who === "new" || who === "other") {
    return E2E_VIEWERS[who];
  }
  return null;
}
