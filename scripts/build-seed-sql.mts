/**
 * Checks seeds/profiles.json against the same lists the site uses and writes
 * the seed migration. Any bad value stops the build of the file.
 *
 *   npx tsx scripts/build-seed-sql.mts
 *
 * Seed profiles are marked is_seed and can all be removed with:
 *   delete from players where is_seed;
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { completeness } from "../src/lib/profile/completeness";
import {
  AGE_BRACKETS,
  ENJOYS,
  EXPERIENCE,
  GENDER,
  GROUP_SIZES,
  HIDEABLE,
  LOOKING_FOR,
  VOICE,
  values,
} from "../src/lib/profile/lists";
import type { Profile } from "../src/lib/profile/types";

const OUT = "drizzle/0006_seed_profiles.sql";
const GAME = "wow-forever";
// Must match the choices seeded for the game in 0003_profiles.sql.
const GAME_LISTS = {
  region: ["us", "eu"],
  modes: ["questing", "dungeons", "raids", "pvp", "professions", "roleplay"],
  class: [
    "warrior",
    "paladin",
    "hunter",
    "rogue",
    "priest",
    "shaman",
    "mage",
    "warlock",
    "druid",
  ],
  role: ["tank", "healer", "damage"],
  faction: ["alliance", "horde"],
  ruleset: ["normal", "pvp", "rp", "rp-pvp"],
};
const CAN_TANK = ["warrior", "paladin", "druid"];
const CAN_HEAL = ["priest", "paladin", "shaman", "druid"];

type SeedCharacter = {
  first_name: string;
  surname: string;
  is_main: boolean;
  class: string;
  role: string[];
  faction: string;
  ruleset: string;
};
type Seed = {
  first_name: string;
  last_name: string;
  display_name: string;
  handle: string;
  email: string;
  tier: number;
  country: string;
  state: string;
  zip_code: string;
  gender: string | null;
  age_bracket: string | null;
  pronouns: string | null;
  bio: string | null;
  voice: string | null;
  discord: string | null;
  enjoys: string[];
  group_sizes: string[];
  mentor_teach: boolean | null;
  mentor_learn: boolean | null;
  style_competitive: number | null;
  style_talkative: number | null;
  style_silly: number | null;
  hidden: string[];
  game: {
    slug: string;
    region: string | null;
    experience: string | null;
    looking_for: string[];
    modes: string[];
  };
  characters: SeedCharacter[];
};

const seeds: Seed[] = JSON.parse(readFileSync("seeds/profiles.json", "utf8"));
const problems: string[] = [];
const bad = (who: string, what: string) => problems.push(`${who}: ${what}`);
const oneOf = (list: string[], v: string | null) =>
  v === null || list.includes(v);
const allOf = (list: string[], vs: string[]) =>
  vs.every((v) => list.includes(v));
const scale = (v: number | null) =>
  v === null || (Number.isInteger(v) && v >= 0 && v <= 100);

const handles = new Set<string>();
for (const s of seeds) {
  const who = s.handle || "(no handle)";
  if (!s.first_name.endsWith("_seed") || !s.last_name.endsWith("_seed"))
    bad(who, "name must end in _seed");
  if (s.display_name !== `${s.first_name} ${s.last_name}`)
    bad(who, "display name");
  if (!/^[a-z0-9-]{3,40}$/.test(s.handle)) bad(who, "handle format");
  if (handles.has(s.handle)) bad(who, "duplicate handle");
  handles.add(s.handle);
  if (s.email !== `${s.handle}@seed.invalid`) bad(who, "email");
  if (!s.country || !s.state || !s.zip_code || s.zip_code.length > 12)
    bad(who, "location");
  if (!oneOf(values(GENDER), s.gender)) bad(who, "gender");
  if (!oneOf(values(AGE_BRACKETS), s.age_bracket)) bad(who, "age bracket");
  if (!oneOf(values(VOICE), s.voice)) bad(who, "voice");
  if (!allOf(values(ENJOYS), s.enjoys)) bad(who, "enjoys");
  if (!allOf(values(GROUP_SIZES), s.group_sizes)) bad(who, "group sizes");
  if (
    !allOf(
      HIDEABLE.map((h) => h.key),
      s.hidden,
    )
  )
    bad(who, "hidden");
  if (![s.style_competitive, s.style_talkative, s.style_silly].every(scale))
    bad(who, "style");
  if ((s.bio ?? "").length > 280) bad(who, "bio too long");
  if (s.game.slug !== GAME) bad(who, "game");
  if (!oneOf(GAME_LISTS.region, s.game.region)) bad(who, "region");
  if (!oneOf(values(EXPERIENCE), s.game.experience)) bad(who, "experience");
  if (!allOf(values(LOOKING_FOR), s.game.looking_for)) bad(who, "looking for");
  if (!allOf(GAME_LISTS.modes, s.game.modes)) bad(who, "modes");
  if (s.characters.length > 12) bad(who, "too many characters");
  if (s.characters.length && s.characters.filter((c) => c.is_main).length !== 1)
    bad(who, "needs exactly one main");
  for (const c of s.characters) {
    if (!c.first_name.endsWith("_seed") || !c.surname.endsWith("_seed"))
      bad(who, "character name must end in _seed");
    if (!GAME_LISTS.class.includes(c.class)) bad(who, `class ${c.class}`);
    if (!c.role.length || !allOf(GAME_LISTS.role, c.role)) bad(who, "role");
    if (c.role.includes("tank") && !CAN_TANK.includes(c.class))
      bad(who, `${c.class} cannot tank`);
    if (c.role.includes("healer") && !CAN_HEAL.includes(c.class))
      bad(who, `${c.class} cannot heal`);
    if (!GAME_LISTS.faction.includes(c.faction)) bad(who, "faction");
    if (!GAME_LISTS.ruleset.includes(c.ruleset)) bad(who, "ruleset");
  }
}
if (problems.length) {
  console.error(`Seed file rejected:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

/** A stable id per handle, so loading twice changes nothing. */
function idFor(key: string): string {
  const h = createHash("sha1").update(`guildzy-seed:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const q = (v: string | null) =>
  v === null ? "null" : `'${v.replace(/'/g, "''")}'`;
const n = (v: number | boolean | null) => (v === null ? "null" : String(v));
const arr = (vs: string[]) =>
  vs.length ? `ARRAY[${vs.map(q).join(", ")}]::text[]` : "'{}'::text[]";
const json = (o: unknown) => `${q(JSON.stringify(o))}::jsonb`;

const playerRows: string[] = [];
const gameRows: string[] = [];
const characterRows: string[] = [];

seeds.forEach((s, i) => {
  const id = idFor(s.handle);
  const style =
    s.style_competitive !== null &&
    s.style_talkative !== null &&
    s.style_silly !== null
      ? {
          competitive: s.style_competitive,
          talkative: s.style_talkative,
          silly: s.style_silly,
        }
      : null;
  const details: Record<string, string | string[]> = {};
  if (s.game.region) details.region = s.game.region;
  if (s.game.modes.length) details.modes = s.game.modes;
  const characters = s.characters.map((c) => ({
    id: idFor(`${s.handle}/${c.first_name} ${c.surname}`),
    gameId: GAME,
    firstName: c.first_name,
    surname: c.surname,
    isMain: c.is_main,
    details: {
      class: c.class,
      role: c.role,
      faction: c.faction,
      ruleset: c.ruleset,
    },
  }));
  const profile: Profile = {
    id,
    role: "player",
    displayName: s.display_name,
    handle: s.handle,
    joinedAt: new Date(0).toISOString(),
    ageBracket: s.age_bracket,
    gender: s.gender,
    style,
    bio: s.bio,
    pronouns: s.pronouns,
    voice: s.voice,
    discord: s.discord,
    country: s.country,
    state: s.state,
    postalCode: s.zip_code,
    enjoys: s.enjoys,
    groupSizes: s.group_sizes,
    mentorTeach: s.mentor_teach,
    mentorLearn: s.mentor_learn,
    hidden: s.hidden,
    avatar: "preset:knight",
    friendsOnly: [],
    showOnline: true,
    completeness: 0,
    games: [
      {
        gameId: GAME,
        isMain: true,
        experience: s.game.experience,
        lookingFor: s.game.looking_for,
        details,
      },
    ],
    characters,
  };
  const percent = completeness(profile).percent;

  playerRows.push(
    `(${q(id)}, ${q(s.email)}, 'player', true, ${q(s.display_name)}, ${q(s.handle)}, now(), now() - interval '${i * 3} hours', ` +
      `${q(s.gender)}, ${q(s.age_bracket)}, ${n(s.style_competitive)}, ${n(s.style_talkative)}, ${n(s.style_silly)}, ` +
      `${q(s.bio)}, ${q(s.pronouns)}, ${q(s.voice)}, ${q(s.discord)}, ${q(s.country)}, ${q(s.state)}, ${q(s.zip_code)}, ` +
      `${arr(s.enjoys)}, ${arr(s.group_sizes)}, ${n(s.mentor_teach)}, ${n(s.mentor_learn)}, ${arr(s.hidden)}, ${percent})`,
  );
  gameRows.push(
    `(${q(id)}, (select id from games where slug = ${q(GAME)}), true, ${q(s.game.experience)}, ${arr(s.game.looking_for)}, ${json(details)})`,
  );
  for (const c of characters) {
    characterRows.push(
      `(${q(c.id)}, ${q(id)}, (select id from games where slug = ${q(GAME)}), ${q(c.firstName)}, ${q(c.surname)}, ${c.isMain}, ${json(c.details)})`,
    );
  }
});

const sql = `-- Seed profiles for testing, built from seeds/profiles.json by
-- scripts/build-seed-sql.mts. Do not edit by hand. Every row is marked
-- is_seed; remove them all with: delete from players where is_seed;
INSERT INTO "players" ("id", "email", "role", "is_seed", "display_name", "handle", "terms_accepted_at", "joined_at",
  "gender", "age_bracket", "style_competitive", "style_talkative", "style_silly",
  "bio", "pronouns", "voice", "discord", "country", "state", "postal_code",
  "enjoys", "group_sizes", "mentor_teach", "mentor_learn", "hidden", "completeness") VALUES
${playerRows.join(",\n")}
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "player_games" ("player_id", "game_id", "is_main", "experience", "looking_for", "details")
SELECT v."player_id"::uuid, v."game_id", v."is_main", v."experience", v."looking_for", v."details" FROM (VALUES
${gameRows.join(",\n")}
) AS v("player_id", "game_id", "is_main", "experience", "looking_for", "details")
WHERE EXISTS (SELECT 1 FROM "players" p WHERE p."id" = v."player_id"::uuid AND p."is_seed")
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "characters" ("id", "player_id", "game_id", "first_name", "surname", "is_main", "details")
SELECT v."id"::uuid, v."player_id"::uuid, v."game_id", v."first_name", v."surname", v."is_main", v."details" FROM (VALUES
${characterRows.join(",\n")}
) AS v("id", "player_id", "game_id", "first_name", "surname", "is_main", "details")
WHERE EXISTS (SELECT 1 FROM "players" p WHERE p."id" = v."player_id"::uuid AND p."is_seed")
ON CONFLICT DO NOTHING;
`;
writeFileSync(OUT, sql);
console.log(
  `Wrote ${OUT}: ${playerRows.length} players, ${characterRows.length} characters.`,
);
