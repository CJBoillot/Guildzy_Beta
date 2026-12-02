import "server-only";
import { cache } from "react";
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
