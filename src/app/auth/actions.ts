"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSupabase } from "@/lib/supabase/server";

export async function signInWithGoogle() {
  const supabase = await getSupabase();
  if (!supabase) redirect("/sign-in?error=unavailable");

  const origin = (await headers()).get("origin");
  if (!origin) redirect("/sign-in?error=failed");

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url) redirect("/sign-in?error=failed");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await getSupabase();
  // Ends the session on every device, not just this one.
  await supabase?.auth.signOut({ scope: "global" });
  redirect("/");
}
