import postgres from "postgres";

/**
 * Seeds the accounts the browser tests sign in as. Only the development
 * server honours the test cookie, and these rows are only ever written to
 * the database the tests point at.
 */
export const MEMBER = "00000000-0000-4000-8000-000000000001";
export const NEWCOMER = "00000000-0000-4000-8000-000000000002";
export const OTHER = "00000000-0000-4000-8000-000000000003";

export default async function globalSetup() {
  const url = process.env.DATABASE_URL;
  if (!url)
    throw new Error(
      "Browser tests need DATABASE_URL (a migrated test database).",
    );
  if (!/localhost|127\.0\.0\.1/.test(url)) {
    throw new Error("Browser tests only run against a local database.");
  }
  const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
  try {
    await sql`delete from players where id in (${MEMBER}, ${NEWCOMER}, ${OTHER})`;
    const [game] = await sql<
      { id: string }[]
    >`select id from games where slug = 'wow-forever'`;
    await sql`
      insert into players (id, email, display_name, handle, age_bracket, terms_accepted_at, joined_at,
        gender, style_competitive, style_talkative, style_silly, bio, enjoys, group_sizes,
        mentor_teach, mentor_learn, voice, completeness)
      values
        (${MEMBER}, 'e2e-member@example.test', 'Testy McTestface', 'testy-mctestface', '35-44', now(), now(),
         'man', 70, 55, 60, 'A returning healer who writes rather long bios to check that text wraps properly on a small phone screen.',
         '{group_pve,story}', '{small,large}', true, false, 'sometimes', 80),
        (${OTHER}, 'e2e-other@example.test', 'Otherplayerwithaverylongname', 'other-player', '45-54', now(), now(),
         'woman', 20, 80, 40, 'Bio of the other player.', '{pvp}', '{duo}', false, true, 'always', 70)
    `;
    await sql`insert into players (id, email) values (${NEWCOMER}, 'e2e-new@example.test')`;
    await sql`update players set discord = 'emberwick#4242' where id = ${OTHER}`;
    await sql`
      insert into player_games (player_id, game_id, is_main, experience, looking_for, details)
      values
        (${MEMBER}, ${game.id}, true, 'journeyman', '{guild,raid_team}', ${sql.json({ region: "us", modes: ["dungeons", "raids"] })}),
        (${OTHER}, ${game.id}, true, 'artisan', '{duo}', ${sql.json({ region: "eu" })})
    `;
    await sql`
      insert into characters (player_id, game_id, first_name, surname, is_main, details)
      values
        (${MEMBER}, ${game.id}, 'Lumenveil', 'Dawnmere', true, ${sql.json({ class: "priest", role: ["healer"], faction: "alliance", ruleset: "normal" })}),
        (${MEMBER}, ${game.id}, 'Brakkor', 'Ironvale', false, ${sql.json({ class: "warrior", role: ["tank", "damage"], faction: "alliance", ruleset: "normal" })}),
        (${OTHER}, ${game.id}, 'Emberwick', 'Sootfall', true, ${sql.json({ class: "mage", role: ["damage"], faction: "horde", ruleset: "pvp" })})
    `;
  } finally {
    await sql.end();
  }
}
