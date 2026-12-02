"use server";

import { redirect } from "next/navigation";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { list, str, yesNo } from "@/lib/form";
import { loadGames, refreshCompleteness } from "@/lib/profile/data";
import {
  AGE_BRACKETS,
  ENJOYS,
  EXPERIENCE,
  GENDER,
  GROUP_SIZES,
  HIDEABLE,
  LOOKING_FOR,
  VOICE,
} from "@/lib/profile/lists";
import {
  cleanCharacterName,
  cleanScale,
  cleanText,
  pick,
  pickOne,
  validateAnswers,
} from "@/lib/profile/validate";

async function start() {
  const viewer = await requireMember();
  const sql = getSql();
  if (!sql) redirect("/profile/edit?error=unavailable");
  return { viewer, sql };
}

/**
 * Each form owns some fields and says who can see each: everyone, friends
 * only, or only the player. Fields owned by other forms are left alone.
 */
function visibilityAfter(
  current: { hidden: string[]; friendsOnly: string[] },
  form: FormData,
): { hidden: string[]; friendsOnly: string[] } {
  const known = new Set<string>(HIDEABLE.map((h) => h.key));
  const owned = list(form, "owns").filter((k) => known.has(k));
  const hidden = current.hidden.filter((k) => !owned.includes(k));
  const friendsOnly = current.friendsOnly.filter((k) => !owned.includes(k));
  for (const key of owned) {
    const choice = str(form, `vis_${key}`);
    if (choice === "hidden") hidden.push(key);
    else if (choice === "friends") friendsOnly.push(key);
  }
  return { hidden, friendsOnly };
}

async function currentVisibility(
  sql: NonNullable<ReturnType<typeof getSql>>,
  id: string,
) {
  const [row] = await sql<{ hidden: string[]; friends_only: string[] }[]>`
    select hidden, friends_only from players where id = ${id}
  `;
  return { hidden: row?.hidden ?? [], friendsOnly: row?.friends_only ?? [] };
}

function done(section: string): never {
  redirect(`/profile/edit?saved=${section}#${section}`);
}
function fail(section: string, error: string): never {
  redirect(`/profile/edit?error=${error}#${section}`);
}

/** Tier 2: gender, play style, and who can see them and the age bracket. */
export async function saveAbout(form: FormData) {
  const { viewer, sql } = await start();
  const gender = pickOne(GENDER, str(form, "gender"));
  const scales = ["competitive", "talkative", "silly"].map((k) =>
    cleanScale(str(form, `style_${k}`)),
  );
  const styleSet =
    form.get("style_set") === "on" && scales.every((s) => s !== null);
  const vis = visibilityAfter(await currentVisibility(sql, viewer.id), form);
  await sql`
    update players set
      gender = ${gender},
      age_bracket = ${pickOne(AGE_BRACKETS, str(form, "age_bracket"))},
      style_competitive = ${styleSet ? scales[0] : null},
      style_talkative = ${styleSet ? scales[1] : null},
      style_silly = ${styleSet ? scales[2] : null},
      hidden = ${vis.hidden},
      friends_only = ${vis.friendsOnly}
    where id = ${viewer.id}
  `;
  await refreshCompleteness(sql, viewer.id);
  done("about");
}

/** Tier 2 and 3: the player's answers for one game. */
export async function saveGame(form: FormData) {
  const { viewer, sql } = await start();
  const games = await loadGames(sql);
  const game = games.find((g) => g.id === str(form, "game_id"));
  if (!game) fail("game", "game");

  const submitted: Record<string, string[]> = {};
  for (const f of game.fields) submitted[f.key] = list(form, `f_${f.key}`);
  const details = validateAnswers(game, "game", submitted);
  if (!details) fail("game", "choices");

  const experience = pickOne(EXPERIENCE, str(form, "experience"));
  const lookingFor = pick(LOOKING_FOR, list(form, "looking_for"));
  const vis = visibilityAfter(await currentVisibility(sql, viewer.id), form);
  await sql`
    update player_games set
      experience = ${experience},
      looking_for = ${lookingFor},
      details = ${sql.json(details)}
    where player_id = ${viewer.id} and game_id = ${game.id}
  `;
  await sql`update players set hidden = ${vis.hidden}, friends_only = ${vis.friendsOnly} where id = ${viewer.id}`;
  await refreshCompleteness(sql, viewer.id);
  done("game");
}

const MAX_CHARACTERS = 12;

/** Add a character. The first one in a game becomes the main. */
export async function addCharacter(form: FormData) {
  const { viewer, sql } = await start();
  const games = await loadGames(sql);
  const game = games.find((g) => g.id === str(form, "game_id"));
  if (!game) fail("characters", "game");

  const firstName = cleanCharacterName(str(form, "first_name") ?? "", true);
  const surname = cleanCharacterName(str(form, "surname") ?? "", false);
  if (!firstName || surname === undefined) fail("characters", "character_name");

  const submitted: Record<string, string[]> = {};
  for (const f of game.fields) submitted[f.key] = list(form, `f_${f.key}`);
  const details = validateAnswers(game, "character", submitted);
  if (!details) fail("characters", "character_fields");

  const [row] = await sql<{ n: number; has_main: boolean; plays: boolean }[]>`
    select count(*)::int as n,
      coalesce(bool_or(is_main), false) as has_main,
      exists (select 1 from player_games where player_id = ${viewer.id} and game_id = ${game.id}) as plays
    from characters where player_id = ${viewer.id} and game_id = ${game.id}
  `;
  if (!row.plays) fail("characters", "game");
  if (row.n >= MAX_CHARACTERS) fail("characters", "too_many");

  await sql`
    insert into characters (player_id, game_id, first_name, surname, is_main, details)
    values (${viewer.id}, ${game.id}, ${firstName}, ${surname}, ${!row.has_main}, ${sql.json(details)})
  `;
  await refreshCompleteness(sql, viewer.id);
  done("characters");
}

/** Make one of the player's own characters the main for its game. */
export async function makeMain(form: FormData) {
  const { viewer, sql } = await start();
  const id = str(form, "character_id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) fail("characters", "character");
  await sql.begin(async (tx) => {
    const [c] = await tx<{ game_id: string }[]>`
      select game_id from characters where id = ${id} and player_id = ${viewer.id}
    `;
    if (!c) return;
    await tx`update characters set is_main = false where player_id = ${viewer.id} and game_id = ${c.game_id} and is_main`;
    await tx`update characters set is_main = true where id = ${id} and player_id = ${viewer.id}`;
  });
  await refreshCompleteness(sql, viewer.id);
  done("characters");
}

/** Remove one of the player's own characters. Another becomes main if needed. */
export async function removeCharacter(form: FormData) {
  const { viewer, sql } = await start();
  const id = str(form, "character_id") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) fail("characters", "character");
  await sql.begin(async (tx) => {
    const [gone] = await tx<{ game_id: string; is_main: boolean }[]>`
      delete from characters where id = ${id} and player_id = ${viewer.id}
      returning game_id, is_main
    `;
    if (gone?.is_main) {
      await tx`
        update characters set is_main = true
        where id = (
          select id from characters
          where player_id = ${viewer.id} and game_id = ${gone.game_id}
          order by created_at limit 1
        )
      `;
    }
  });
  await refreshCompleteness(sql, viewer.id);
  done("characters");
}

/** Tier 3: everything else. */
export async function saveExtras(form: FormData) {
  const { viewer, sql } = await start();
  const vis = visibilityAfter(await currentVisibility(sql, viewer.id), form);
  await sql`
    update players set
      bio = ${cleanText(str(form, "bio"), 280)},
      pronouns = ${cleanText(str(form, "pronouns"), 24)},
      voice = ${pickOne(VOICE, str(form, "voice"))},
      discord = ${cleanText(str(form, "discord"), 40)},
      country = ${cleanText(str(form, "country"), 56)},
      state = ${cleanText(str(form, "state"), 56)},
      postal_code = ${cleanText(str(form, "postal_code"), 12)},
      enjoys = ${pick(ENJOYS, list(form, "enjoys"))},
      group_sizes = ${pick(GROUP_SIZES, list(form, "group_sizes"))},
      mentor_teach = ${yesNo(form, "mentor_teach")},
      mentor_learn = ${yesNo(form, "mentor_learn")},
      hidden = ${vis.hidden},
      friends_only = ${vis.friendsOnly}
    where id = ${viewer.id}
  `;
  await refreshCompleteness(sql, viewer.id);
  done("extras");
}
