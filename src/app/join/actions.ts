"use server";

import { redirect } from "next/navigation";
import { getSql } from "@/db/client";
import { requireViewer } from "@/lib/auth";
import { str } from "@/lib/form";
import { refreshCompleteness } from "@/lib/profile/data";
import { cleanDisplayName, slugifyHandle } from "@/lib/profile/validate";

/**
 * Join, screen 1: confirm being 18 or older and accept the terms. This is
 * the player's own statement; no date of birth is asked for or stored.
 */
export async function confirmAge(form: FormData) {
  const viewer = await requireViewer();
  const sql = getSql();
  if (!sql) redirect("/join?error=unavailable");

  // Guildzy is for adults. Without this, nothing is saved.
  if (form.get("adult") !== "on") redirect("/join?error=adult");
  if (form.get("terms") !== "on") redirect("/join?error=terms");

  await sql`
    update players set terms_accepted_at = now() where id = ${viewer.id}
  `;
  redirect("/join");
}

/** Join, screen 2: display name and main game. Completes Tier 1. */
export async function chooseNameAndGame(form: FormData) {
  const viewer = await requireViewer();
  const sql = getSql();
  if (!sql) redirect("/join?error=unavailable");
  if (!viewer.ageChecked) redirect("/join");
  if (viewer.joined) redirect("/profile");

  const name = cleanDisplayName(str(form, "display_name") ?? "");
  if (!name) redirect("/join?error=name");
  const gameSlug = str(form, "game") ?? "";
  const [game] = await sql<{ id: string }[]>`
    select id from games where slug = ${gameSlug} and status = 'live'
  `;
  if (!game) redirect("/join?error=game");

  // The handle is the address of the profile. Try the plain one first, then
  // numbered ones; the database's unique rule settles any race.
  const base = slugifyHandle(name);
  const tries = [
    base,
    ...[2, 3, 4, 5].map((n) => `${base.slice(0, 22)}-${n}`),
    `${base.slice(0, 17)}-${Math.random().toString(36).slice(2, 8)}`,
  ];
  let saved = false;
  for (const handle of tries) {
    const rows = await sql`
      update players
         set display_name = ${name}, handle = ${handle}, joined_at = now()
       where id = ${viewer.id}
         and not exists (select 1 from players where handle = ${handle} and id <> ${viewer.id})
      returning id
    `.catch(() => []);
    if (rows.length > 0) {
      saved = true;
      break;
    }
  }
  if (!saved) redirect("/join?error=name");

  await sql`
    insert into player_games (player_id, game_id, is_main)
    values (${viewer.id}, ${game.id}, true)
    on conflict do nothing
  `;
  await refreshCompleteness(sql, viewer.id);
  redirect("/profile");
}
