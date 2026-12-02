import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { completeness } from "@/lib/profile/completeness";
import { avatarUrl, isPreset, pictureType } from "@/lib/avatars";
import { canSee, visibleTo } from "@/lib/profile/privacy";
import type { GameDef, Profile } from "@/lib/profile/types";
import {
  cleanCharacterName,
  cleanDisplayName,
  cleanScale,
  slugifyHandle,
  validateAnswers,
} from "@/lib/profile/validate";

const GAME = "11111111-1111-4111-8111-111111111111";
const base: Profile = {
  id: "a",
  role: "player",
  displayName: "Codipherus",
  handle: "codipherus",
  joinedAt: "2026-12-02T00:00:00.000Z",
  ageBracket: null,
  gender: null,
  style: null,
  bio: null,
  pronouns: null,
  voice: null,
  discord: null,
  country: null,
  state: null,
  postalCode: null,
  enjoys: [],
  groupSizes: [],
  mentorTeach: null,
  mentorLearn: null,
  hidden: ["gender", "age_bracket", "pronouns", "discord"],
  avatar: null,
  friendsOnly: [],
  showOnline: true,
  completeness: 0,
  games: [
    {
      gameId: GAME,
      isMain: true,
      experience: null,
      lookingFor: [],
      details: {},
    },
  ],
  characters: [],
};
const main = {
  id: "c1",
  gameId: GAME,
  firstName: "Lumen",
  surname: "Dawn",
  isMain: true,
  details: { class: "priest" },
};
const alt = {
  id: "c2",
  gameId: GAME,
  firstName: "Brak",
  surname: null,
  isMain: false,
  details: { class: "warrior" },
};
const full: Profile = {
  ...base,
  avatar: "custom:1700000000000",
  gender: "man",
  ageBracket: "35-44",
  style: { competitive: 70, talkative: 50, silly: 60 },
  bio: "Hi",
  pronouns: "he/him",
  voice: "sometimes",
  discord: "cody#1",
  enjoys: ["group_pve"],
  groupSizes: ["small"],
  mentorTeach: true,
  mentorLearn: false,
  games: [
    {
      gameId: GAME,
      isMain: true,
      experience: "journeyman",
      lookingFor: ["guild"],
      details: { region: "us", modes: ["raids"] },
    },
  ],
  characters: [main, alt],
};

describe("completeness", () => {
  it("is 30 for someone who has only joined", () => {
    const c = completeness(base);
    expect(c.percent).toBe(30);
    expect(c.t1.points).toBe(30);
    expect(c.t2.points).toBe(0);
    expect(c.next?.key).toBe("main_character");
  });
  it("reaches 100 when all three tiers are filled", () => {
    const c = completeness(full);
    expect(c.percent).toBe(100);
    expect(c.next).toBeNull();
  });
  it("does not need an alt to reach 100", () => {
    const noAlt = { ...full, characters: [main] };
    expect(completeness(noAlt).percent).toBe(100);
    expect(completeness(noAlt).t3.items.map((i) => i.key)).not.toContain("alt");
  });
  it("counts a field that is filled in but hidden", () => {
    const shown = completeness({ ...full, hidden: [] }).percent;
    const hidden = completeness({
      ...full,
      hidden: ["gender", "discord", "bio"],
    }).percent;
    expect(hidden).toBe(shown);
  });
  it("gives 75 for tiers 1 and 2 with no extras", () => {
    const c = completeness({
      ...base,
      avatar: "preset:knight",
      gender: "man",
      ageBracket: "25-34",
      style: { competitive: 1, talkative: 2, silly: 3 },
      games: [
        {
          gameId: GAME,
          isMain: true,
          experience: "master",
          lookingFor: ["duo"],
          details: { region: "eu" },
        },
      ],
      characters: [main],
    });
    expect(c.percent).toBe(75);
    expect(c.next?.key).toBe("bio");
  });
});

describe("privacy", () => {
  it("lets the owner see everything", () => {
    expect(visibleTo("a", full)).toBe(full);
    expect(canSee("a", full, "gender")).toBe(true);
  });
  it("removes hidden fields for anyone else", () => {
    const seen = visibleTo("b", full);
    expect(seen.gender).toBeNull();
    expect(seen.ageBracket).toBeNull();
    expect(seen.pronouns).toBeNull();
    expect(seen.discord).toBeNull();
    expect(seen.bio).toBe("Hi");
    expect(seen.games[0].details.region).toBe("us");
  });
  it("never passes on the list of hidden fields", () => {
    const seen = visibleTo("b", full);
    expect(seen.hidden).toEqual([]);
    expect(JSON.stringify(seen)).not.toContain("35-44");
  });
  it("hides region, experience, looking-for and alts when asked", () => {
    const seen = visibleTo("b", {
      ...full,
      hidden: ["region", "experience", "looking_for", "alts", "play_style"],
    });
    expect(seen.games[0].details.region).toBeUndefined();
    expect(seen.games[0].experience).toBeNull();
    expect(seen.games[0].lookingFor).toEqual([]);
    expect(seen.characters.map((c) => c.id)).toEqual(["c1"]);
    expect(seen.style).toBeNull();
  });
  it("never passes on the postal code, and hides country and state when asked", () => {
    const placed = {
      ...full,
      country: "United States",
      state: "Florida",
      postalCode: "32801",
    };
    const seen = visibleTo("b", placed);
    expect(seen.postalCode).toBeNull();
    expect(seen.state).toBe("Florida");
    expect(JSON.stringify(seen)).not.toContain("32801");
    const hidden = visibleTo("b", { ...placed, hidden: ["location"] });
    expect(hidden.country).toBeNull();
    expect(hidden.state).toBeNull();
  });
  it("shows friends-only fields to friends and nobody else", () => {
    const shy = { ...full, hidden: [], friendsOnly: ["discord", "gender"] };
    const stranger = visibleTo("b", shy);
    expect(stranger.discord).toBeNull();
    expect(stranger.gender).toBeNull();
    expect(stranger.friendsOnly).toEqual([]);
    const friend = visibleTo("b", shy, true);
    expect(friend.discord).toBe(shy.discord);
    expect(friend.gender).toBe(shy.gender);
    expect(canSee("b", shy, "discord")).toBe(false);
    expect(canSee("b", shy, "discord", true)).toBe(true);
  });
  it("keeps hidden fields from friends too", () => {
    const seen = visibleTo("b", full, true);
    expect(seen.gender).toBeNull();
    expect(seen.postalCode).toBeNull();
  });
  it("always shows the main character", () => {
    const seen = visibleTo("b", { ...full, hidden: ["alts"] });
    expect(seen.characters[0].isMain).toBe(true);
  });
});

describe("validation", () => {
  const game: GameDef = {
    id: GAME,
    slug: "g",
    name: "G",
    fields: [
      {
        key: "class",
        label: "Class",
        scope: "character",
        kind: "single",
        required: true,
        options: [
          { value: "priest", label: "Priest", hidden: false },
          { value: "old", label: "Old", hidden: true },
        ],
      },
      {
        key: "role",
        label: "Role",
        scope: "character",
        kind: "multi",
        required: true,
        options: [
          { value: "tank", label: "Tank", hidden: false },
          { value: "healer", label: "Healer", hidden: false },
        ],
      },
      {
        key: "region",
        label: "Region",
        scope: "game",
        kind: "single",
        required: false,
        options: [{ value: "us", label: "US", hidden: false }],
      },
    ],
  };
  it("accepts valid answers and drops unknown keys", () => {
    expect(
      validateAnswers(game, "character", {
        class: ["priest"],
        role: ["healer", "tank"],
        junk: ["x"],
      }),
    ).toEqual({
      class: "priest",
      role: ["healer", "tank"],
    });
  });
  it("refuses a missing required field, an unknown value, a hidden value, or two values for a single choice", () => {
    expect(
      validateAnswers(game, "character", { class: ["priest"] }),
    ).toBeNull();
    expect(
      validateAnswers(game, "character", { class: ["wizard"], role: ["tank"] }),
    ).toBeNull();
    expect(
      validateAnswers(game, "character", { class: ["old"], role: ["tank"] }),
    ).toBeNull();
    expect(validateAnswers(game, "game", { region: ["us", "us2"] })).toBeNull();
  });
  it("lets optional fields be empty", () => {
    expect(validateAnswers(game, "game", {})).toEqual({});
  });
  it("cleans names and handles", () => {
    expect(cleanDisplayName("  Cody   B  ")).toBe("Cody B");
    expect(cleanDisplayName("ab")).toBeNull();
    expect(cleanDisplayName("<script>")).toBeNull();
    expect(slugifyHandle("Cody B!")).toBe("cody-b");
    expect(slugifyHandle("Éowyn")).toBe("eowyn");
    expect(slugifyHandle("李雷")).toMatch(/^player/);
    expect(cleanCharacterName("Lumen", true)).toBe("Lumen");
    expect(cleanCharacterName("", false)).toBeNull();
    expect(cleanCharacterName("", true)).toBeUndefined();
    expect(cleanCharacterName("L33t", true)).toBeUndefined();
  });
  it("accepts only whole numbers from 0 to 100 on a scale", () => {
    expect(cleanScale("55")).toBe(55);
    expect(cleanScale("101")).toBeNull();
    expect(cleanScale("abc")).toBeNull();
    expect(cleanScale(null)).toBeNull();
  });
});

describe("migrations", () => {
  it("never name the public schema, so previews stay in their own schema", () => {
    for (const file of readdirSync("drizzle").filter((f) =>
      f.endsWith(".sql"),
    )) {
      expect(readFileSync(`drizzle/${file}`, "utf8"), file).not.toContain(
        '"public".',
      );
    }
  });
});

describe("profile pictures", () => {
  it("builds addresses for free avatars and uploads, and nothing else", () => {
    expect(avatarUrl("p1", "preset:dryad")).toBe("/avatars/dryad.webp");
    expect(avatarUrl("p1", "custom:1700000000000")).toBe(
      "/avatar/p1/1700000000000",
    );
    expect(avatarUrl("p1", null)).toBeNull();
    expect(avatarUrl("p1", "preset:../../secret")).toBeNull();
    expect(avatarUrl("p1", "custom:abc")).toBeNull();
    expect(avatarUrl("p1", "https://example.com/x.png")).toBeNull();
    expect(isPreset("lich")).toBe(true);
    expect(isPreset("nope")).toBe(false);
  });
  it("accepts only real WebP and JPEG data", () => {
    const pad = new Array(8).fill(0);
    const webp = Uint8Array.from([
      0x52,
      0x49,
      0x46,
      0x46,
      1,
      2,
      3,
      4,
      0x57,
      0x45,
      0x42,
      0x50,
      ...pad,
    ]);
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, ...pad, ...pad]);
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, ...pad, ...pad]);
    const html = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    expect(pictureType(webp)).toBe("image/webp");
    expect(pictureType(jpeg)).toBe("image/jpeg");
    expect(pictureType(png)).toBeNull();
    expect(pictureType(html)).toBeNull();
    expect(pictureType(new Uint8Array(3))).toBeNull();
  });
});
