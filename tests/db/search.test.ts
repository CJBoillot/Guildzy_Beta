import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { filterDefs, parseFilters } from "@/lib/discover/filters";
import { searchPlayers } from "@/lib/discover/search";
import { loadGames } from "@/lib/profile/data";
import type { GameDef } from "@/lib/profile/types";

const url = process.env.TEST_DATABASE_URL;
const sql = url ? postgres(url, { prepare: false, max: 1 }) : null;
const tag = `zq${Date.now()}`;
let game: GameDef;
const ids: Record<string, string> = {};

type Extra = Partial<{
  gender: string;
  age: string;
  hidden: string[];
  bio: string;
  country: string;
  state: string;
  exp: string;
  lf: string[];
  region: string;
  completeness: number;
  chars: {
    first: string;
    main: boolean;
    cls: string;
    role: string[];
    faction: string;
    ruleset: string;
  }[];
}>;

async function member(name: string, x: Extra = {}) {
  const id = randomUUID();
  ids[name] = id;
  const handle = `${name}-${tag}`.toLowerCase();
  await sql!`
    insert into players (id, email, display_name, handle, terms_accepted_at, joined_at,
      gender, age_bracket, hidden, bio, country, state, completeness)
    values (${id}, ${handle + "@example.test"}, ${name + " " + tag}, ${handle}, now(), now(),
      ${x.gender ?? null}, ${x.age ?? null}, ${x.hidden ?? []}, ${x.bio ?? null},
      ${x.country ?? null}, ${x.state ?? null}, ${x.completeness ?? 50})
  `;
  const details: Record<string, string> = {};
  if (x.region) details.region = x.region;
  await sql!`
    insert into player_games (player_id, game_id, is_main, experience, looking_for, details)
    values (${id}, ${game.id}, true, ${x.exp ?? null}, ${x.lf ?? []}, ${sql!.json(details)})
  `;
  for (const c of x.chars ?? []) {
    await sql!`
      insert into characters (player_id, game_id, first_name, is_main, details)
      values (${id}, ${game.id}, ${c.first}, ${c.main},
        ${sql!.json({ class: c.cls, role: c.role, faction: c.faction, ruleset: c.ruleset })})
    `;
  }
}

/** Search among this test's own players only. */
async function find(
  params: Record<string, string | string[]>,
  viewer: string = randomUUID(),
) {
  const f = parseFilters({ q: tag, n: "120", ...params }, filterDefs(game));
  const r = await searchPlayers(sql!, viewer, f);
  return { ...r, names: r.cards.map((c) => c.displayName.split(" ")[0]) };
}

describe.skipIf(!sql)("discover search", () => {
  beforeAll(async () => {
    [game] = await loadGames(sql!);
    await member("Open", {
      gender: "woman",
      age: "25-34",
      exp: "master",
      lf: ["guild"],
      region: "us",
      country: "Testland",
      state: "North",
      completeness: 90,
      chars: [
        {
          first: "Lumen",
          main: true,
          cls: "priest",
          role: ["healer"],
          faction: "alliance",
          ruleset: "normal",
        },
        {
          first: "Brak",
          main: false,
          cls: "warrior",
          role: ["tank"],
          faction: "horde",
          ruleset: "pvp",
        },
      ],
    });
    await member("Private", {
      gender: "woman",
      age: "25-34",
      exp: "master",
      region: "us",
      country: "Hiddenland",
      bio: "secret hobby",
      hidden: [
        "gender",
        "age_bracket",
        "experience",
        "region",
        "location",
        "alts",
        "bio",
      ],
      completeness: 80,
      chars: [
        {
          first: "Ember",
          main: true,
          cls: "mage",
          role: ["damage"],
          faction: "horde",
          ruleset: "pvp",
        },
        {
          first: "Shield",
          main: false,
          cls: "warrior",
          role: ["tank"],
          faction: "horde",
          ruleset: "pvp",
        },
      ],
    });
    await member("Bare", { completeness: 30 });
  });
  afterAll(async () => {
    await sql!`delete from players where email like ${"%-" + tag + "@example.test"}`;
    await sql!.end();
  });

  it("with no filters, lists everyone, fullest first, with a total", async () => {
    const r = await find({});
    expect(r.names).toEqual(["Open", "Private", "Bare"]);
    expect(r.total).toBe(3);
  });

  it("leaves the viewer out of their own results", async () => {
    expect((await find({}, ids.Open)).names).toEqual(["Private", "Bare"]);
  });

  it("a gender search never finds a player who hides their gender", async () => {
    expect((await find({ gender: "woman" })).names).toEqual(["Open"]);
    expect((await find({ age: "25-34" })).names).toEqual(["Open"]);
    expect((await find({ exp: "master" })).names).toEqual(["Open"]);
    expect((await find({ region: "us" })).names).toEqual(["Open"]);
    expect((await find({ country: "Hiddenland" })).names).toEqual([]);
  });

  it("the cards never carry a value the player hides", async () => {
    const r = await find({});
    const hidden = r.cards.find((c) => c.displayName.startsWith("Private"))!;
    expect(hidden.experience).toBeNull();
    expect(hidden.region).toBeNull();
    expect(hidden.country).toBeNull();
    const open = r.cards.find((c) => c.displayName.startsWith("Open"))!;
    expect(open).toMatchObject({
      experience: "master",
      region: "us",
      country: "Testland",
      lookingFor: ["guild"],
    });
  });

  it("matches the main only, unless alts are included", async () => {
    expect((await find({ cls: "warrior" })).names).toEqual([]);
    const withAlts = await find({ cls: "warrior", alts: "1" });
    // Private has a warrior alt too, but hides alts.
    expect(withAlts.names).toEqual(["Open"]);
    expect(withAlts.cards[0].character).toMatchObject({
      firstName: "Brak",
      isMain: false,
    });
  });

  it("needs class, role, faction and ruleset to match on the same character", async () => {
    expect(
      (await find({ cls: "priest", role: "healer", faction: "alliance" }))
        .names,
    ).toEqual(["Open"]);
    // A priest main and a tank alt do not make a priest tank.
    expect(
      (await find({ cls: "priest", role: "tank", alts: "1" })).names,
    ).toEqual([]);
    expect((await find({ role: ["tank", "healer"] })).names).toEqual(["Open"]);
  });

  it("finds players by character name, but not through a hidden bio or hidden alt", async () => {
    const byChar = await searchPlayers(
      sql!,
      randomUUID(),
      parseFilters({ q: "Lumen", cls: "priest" }, filterDefs(game)),
    );
    expect(byChar.cards.map((c) => c.handle)).toContain(`open-${tag}`);
    const f = (q: string) =>
      searchPlayers(sql!, randomUUID(), parseFilters({ q }, filterDefs(game)));
    expect((await f("secret hobby")).cards.map((c) => c.handle)).not.toContain(
      `private-${tag}`,
    );
    expect((await f("Shield")).cards.map((c) => c.handle)).not.toContain(
      `private-${tag}`,
    );
  });

  it("only offers countries that someone shows", async () => {
    const { countries } = await find({});
    expect(countries).toContain("Testland");
    expect(countries).not.toContain("Hiddenland");
  });

  it("treats wildcard characters in a search as plain text", async () => {
    const r = await searchPlayers(
      sql!,
      randomUUID(),
      parseFilters({ q: "%" }, filterDefs(game)),
    );
    expect(r.total).toBe(0);
  });

  it("still returns the country list when nothing matches", async () => {
    const r = await find({
      cls: "druid",
      faction: "alliance",
      ruleset: "rp-pvp",
      gender: "man",
    });
    expect(r.cards).toEqual([]);
    expect(r.total).toBe(0);
    expect(r.countries.length).toBeGreaterThan(0);
  });
});
