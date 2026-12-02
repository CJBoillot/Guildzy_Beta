import { describe, expect, it } from "vitest";
import {
  PAGE_SIZE,
  activeChips,
  filterDefs,
  parseFilters,
  privacyNotes,
  toQuery,
} from "@/lib/discover/filters";
import type { GameDef } from "@/lib/profile/types";

const opt = (value: string, hidden = false) => ({
  value,
  label: value.toUpperCase(),
  hidden,
});
const game: GameDef = {
  id: "g",
  slug: "g",
  name: "G",
  fields: [
    {
      key: "class",
      label: "Class",
      scope: "character",
      kind: "single",
      required: true,
      options: [opt("priest"), opt("mage"), opt("retired", true)],
    },
    {
      key: "role",
      label: "Role",
      scope: "character",
      kind: "multi",
      required: true,
      options: [opt("tank"), opt("healer")],
    },
    {
      key: "region",
      label: "Region",
      scope: "game",
      kind: "single",
      required: false,
      options: [opt("us"), opt("eu")],
    },
  ],
};
const defs = filterDefs(game);

describe("discover filters", () => {
  it("keeps only choices that are on the lists", () => {
    const f = parseFilters(
      {
        cls: ["priest", "wizard", "retired"],
        gender: "woman",
        exp: ["master", "god"],
        junk: "x",
      },
      defs,
    );
    expect(f.picks).toEqual({
      cls: ["priest"],
      gender: ["woman"],
      exp: ["master"],
    });
  });
  it("has safe defaults for an empty address", () => {
    const f = parseFilters({}, defs);
    expect(f).toMatchObject({
      picks: {},
      q: "",
      alts: false,
      sort: "full",
      shown: PAGE_SIZE,
    });
    expect(toQuery(f)).toBe("");
  });
  it("cannot be asked for more than the page cap, or a bad sort", () => {
    const f = parseFilters({ n: "99999", sort: "drop table" }, defs);
    expect(f.shown).toBe(120);
    expect(f.sort).toBe("full");
  });
  it("trims and shortens free text", () => {
    const f = parseFilters({ q: `  lumen   ${"x".repeat(80)}` }, defs);
    expect(f.q.startsWith("lumen x")).toBe(true);
    expect(f.q.length).toBe(40);
  });
  it("round-trips through the address", () => {
    const f = parseFilters(
      {
        cls: ["priest", "mage"],
        role: "healer",
        alts: "1",
        teach: "1",
        country: "Spain",
        q: "ab",
        sort: "new",
      },
      defs,
    );
    const again = parseFilters(
      Object.fromEntries(
        [...new URLSearchParams(toQuery(f))].reduce(
          (m, [k, v]) => m.set(k, [...(m.get(k) ?? []), v]),
          new Map<string, string[]>(),
        ),
      ),
      defs,
    );
    expect(again).toEqual(f);
  });
  it("makes one removable chip per choice, each link dropping just that choice", () => {
    const f = parseFilters(
      { cls: ["priest", "mage"], gender: "woman", alts: "1" },
      defs,
    );
    const chips = activeChips(f, defs);
    expect(chips.map((c) => c.label)).toEqual([
      "Class: PRIEST",
      "Class: MAGE",
      "Gender: Woman",
      "Including alts",
    ]);
    expect(chips[0].href).toBe("/discover?cls=mage&gender=woman&alts=1");
    expect(chips[2].href).toBe("/discover?cls=priest&cls=mage&alts=1");
  });
  it("names the private fields a search touches", () => {
    expect(privacyNotes(parseFilters({ cls: "priest" }, defs), defs)).toEqual(
      [],
    );
    expect(
      privacyNotes(
        parseFilters(
          { gender: "woman", age: "18-24", comp: "low", talk: "high" },
          defs,
        ),
        defs,
      ),
    ).toEqual(["play style", "gender", "age range"]);
    expect(
      privacyNotes(parseFilters({ state: "Ohio", alts: "1" }, defs), defs),
    ).toEqual(["location", "alts"]);
  });
  it("does not offer 'prefer not to say' as a gender to search for", () => {
    expect(
      defs.find((d) => d.param === "gender")!.options.map((o) => o.value),
    ).toEqual(["woman", "man", "nonbinary"]);
  });
});
