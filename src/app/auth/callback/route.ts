import { NextResponse, type NextRequest } from "next/server";
import { getSql } from "@/db/client";
import { claimAccount } from "@/lib/accounts";
import { getSupabase } from "@/lib/supabase/server";

/**
 * Google sends the player back here. The code is exchanged for a session,
 * then the account is looked up or created from an invite. Someone who is not
 * invited is signed straight back out. All of it happens on the server.
 */
export async function GET(request: NextRequest) {
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/sign-in?error=${reason}`, request.url));

  const code = request.nextUrl.searchParams.get("code");
  const supabase = await getSupabase();
  const sql = getSql();
  if (!supabase || !sql) return fail("unavailable");
  if (!code) return fail("failed");

  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) return fail("failed");

  // Ask the auth server who this is; do not trust the cookie on its own.
  const { data, error } = await supabase.auth.getUser();
  const user = data?.user;
  if (error || !user?.email || !user.email_confirmed_at) {
    await supabase.auth.signOut();
    return fail("failed");
  }

  let account;
  try {
    account = await claimAccount(sql, user.id, user.email);
  } catch {
    console.error("auth callback: could not look up or create the account");
    await supabase.auth.signOut();
    return fail("failed");
  }

  if (!account) {
    await supabase.auth.signOut();
    return fail("not-invited");
  }
  return NextResponse.redirect(new URL("/discover", request.url));
}
