import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import {
  loadDiscover,
  loadGames,
  loadProfile,
  refreshCompleteness,
} from "@/lib/profile/data";

const url = process.env.TEST_DATABASE_URL;
const sql = url ? postgres(url, { prepare: false, max: 1 }) : null;
const tag = `p${Date.now()}`;

async function member(name: string) {
  const id = randomUUID();
  const handle = `${name}-${tag}`.toLowerCase();
  await sql!`
    insert into players (id, email, display_name, handle, age_bracket, terms_accepted_at, joined_at)
    values (${id}, ${handle + "@example.test"}, ${name}, ${handle}, '35-44', now(), now())
  `;
  return { id, handle };
}

describe.skipIf(!sql)("profile data", () => {
  afterAll(async () => {
    await sql!`delete from players where email like ${"%-" + tag + "@example.test"}`;
    await sql!.end();
  });

  it("loads the seeded game with its fields and choices", async () => {
    const games = await loadGames(sql!);
    const wow = games.find((g) => g.slug === "wow-forever")!;
    expect(wow.name).toBe("World of Warcraft: Forever");
    expect(wow.fields.find((f) => f.key === "class")!.options).toHaveLength(9);
    expect(
      wow.fields.filter((f) => f.scope === "character").map((f) => f.key),
    ).toEqual(["class", "role", "faction", "ruleset"]);
  });

  it("loads a profile with its game and characters, and scores it", async () => {
    const [wow] = await loadGames(sql!);
    const { id, handle } = await member("Loader");
    await sql!`insert into player_games (player_id, game_id, is_main) values (${id}, ${wow.id}, true)`;
    expect(await refreshCompleteness(sql!, id)).toBe(36);

    await sql!`
      insert into characters (player_id, game_id, first_name, surname, is_main, details)
      values (${id}, ${wow.id}, 'Lumen', 'Dawn', true, ${sql!.json({ class: "priest", role: ["healer"], faction: "alliance", ruleset: "normal" })})
    `;
    expect(await refreshCompleteness(sql!, id)).toBe(43);

    const byHandle = await loadProfile(sql!, { handle });
    expect(byHandle?.id).toBe(id);
    expect(byHandle?.characters[0].details.class).toBe("priest");
    expect(byHandle?.ageBracket).toBe("35-44");
    expect(byHandle?.completeness).toBe(43);
  });

  it("does not load someone who has not finished joining", async () => {
    const id = randomUUID();
    await sql!`insert into players (id, email) values (${id}, ${"half-" + tag + "@example.test"})`;
    expect(await loadProfile(sql!, { id })).toBeNull();
  });

  it("allows only one main character per game", async () => {
    const [wow] = await loadGames(sql!);
    const { id } = await member("Mains");
    await sql!`insert into player_games (player_id, game_id, is_main) values (${id}, ${wow.id}, true)`;
    await sql!`insert into characters (player_id, game_id, first_name, is_main) values (${id}, ${wow.id}, 'One', true)`;
    await expect(
      sql!`insert into characters (player_id, game_id, first_name, is_main) values (${id}, ${wow.id}, 'Two', true)`,
    ).rejects.toThrow();
  });

  it("lists other players fullest first and leaves the viewer out", async () => {
    const [wow] = await loadGames(sql!);
    const a = await member("Fuller");
    const b = await member("Thinner");
    await sql!`insert into player_games (player_id, game_id, is_main) values (${a.id}, ${wow.id}, true), (${b.id}, ${wow.id}, true)`;
    await sql!`update players set completeness = 90 where id = ${a.id}`;
    await sql!`update players set completeness = 30 where id = ${b.id}`;
    const cards = (await loadDiscover(sql!, b.id, 1000)).filter((c) =>
      c.handle.endsWith(tag),
    );
    expect(cards.map((c) => c.handle)).not.toContain(b.handle);
    const mine = (await loadDiscover(sql!, randomUUID(), 1000)).filter((c) =>
      [a.handle, b.handle].includes(c.handle),
    );
    expect(mine.map((c) => c.handle)).toEqual([a.handle, b.handle]);
  });
});
