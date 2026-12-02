"use server";

import { redirect } from "next/navigation";
import { getSql } from "@/db/client";
import { requireViewer } from "@/lib/auth";
import { str } from "@/lib/form";
import { ageOn, isValidBirthDate } from "@/lib/profile/age";
import { refreshCompleteness } from "@/lib/profile/data";
import { cleanDisplayName, slugifyHandle } from "@/lib/profile/validate";

/** Join, screen 1: accept the terms and pass the 18+ check. */
export async function confirmAge(form: FormData) {
  const viewer = await requireViewer();
  const sql = getSql();
  if (!sql) redirect("/join?error=unavailable");

  if (form.get("terms") !== "on") redirect("/join?error=terms");
  const dob = str(form, "dob") ?? "";
  if (!isValidBirthDate(dob)) redirect("/join?error=date");
  // Guildzy is for adults. Nothing about an under-18 visitor is stored.
  if (ageOn(dob) < 18) redirect("/join?error=under18");

  await sql`
    update players
       set date_of_birth = ${dob}, terms_accepted_at = now()
     where id = ${viewer.id}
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
