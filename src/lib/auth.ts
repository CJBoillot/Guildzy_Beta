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
  const testViewer = await devTestViewer();
  if (testViewer) return testViewer;
  const supabase = await getSupabase();
  const sql = getSql();
  if (!supabase || !sql) return null;

  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  return timed(() => findAccount(sql, userId));
});

export async function requireViewer(): Promise<Account> {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  return viewer;
}

/**
 * Layout tests need a signed-in page without a real Google account. This is
 * honoured only by the development server: production builds replace
 * NODE_ENV at build time, so this branch is removed from them entirely.
 */
async function devTestViewer(): Promise<Account | null> {
  if (process.env.NODE_ENV === "production") return null;
  const email = process.env.E2E_VIEWER_EMAIL;
  if (!email) return null;
  // The test opts in per request, so signed-out pages can be tested too.
  if (!(await cookies()).has("e2e-viewer")) return null;
  return {
    id: "00000000-0000-4000-8000-000000000000",
    email,
    role:
      process.env.E2E_VIEWER_ROLE === "super_admin" ? "super_admin" : "player",
  };
}
