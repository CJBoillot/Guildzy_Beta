import {
  AGE_BRACKETS,
  ENJOYS,
  EXPERIENCE,
  GENDER,
  GROUP_SIZES,
  LOOKING_FOR,
  VOICE,
} from "@/lib/profile/lists";
import type { GameDef } from "@/lib/profile/types";

type Option = { value: string; label: string };

/** Each play-style scale is searched in three bands. */
export const STYLE_BANDS = {
  comp: [
    { value: "low", label: "Competitive" },
    { value: "mid", label: "In between" },
    { value: "high", label: "Casual" },
  ],
  talk: [
    { value: "low", label: "Quiet" },
    { value: "mid", label: "In between" },
    { value: "high", label: "Talkative" },
  ],
  silly: [
    { value: "low", label: "Serious" },
    { value: "mid", label: "In between" },
    { value: "high", label: "Silly" },
  ],
} as const;

export const SORTS = [
  { value: "full", label: "Fullest profiles" },
  { value: "new", label: "Newest members" },
  { value: "name", label: "Name, A to Z" },
] as const;

export const PAGE_SIZE = 24;
const MAX_SHOWN = 120;

/**
 * One searchable thing. `hideKey` names the privacy switch that covers it:
 * when a filter on it is in use, players who hide that field are left out,
 * because appearing in the results would give the hidden value away.
 */
export type FilterDef = {
  param: string;
  label: string;
  group: "Character" | "Game" | "How they play" | "About them";
  options: readonly Option[];
  hideKey?: string;
  hideLabel?: string;
};

export function filterDefs(game: GameDef | undefined): FilterDef[] {
  const opts = (key: string): Option[] =>
    game?.fields
      .find((f) => f.key === key)
      ?.options.filter((o) => !o.hidden)
      .map((o) => ({ value: o.value, label: o.label })) ?? [];
  return [
    {
      param: "cls",
      label: "Class",
      group: "Character",
      options: opts("class"),
    },
    { param: "role", label: "Role", group: "Character", options: opts("role") },
    {
      param: "faction",
      label: "Faction",
      group: "Character",
      options: opts("faction"),
    },
    {
      param: "ruleset",
      label: "Ruleset",
      group: "Character",
      options: opts("ruleset"),
    },
    {
      param: "region",
      label: "Region",
      group: "Game",
      options: opts("region"),
      hideKey: "region",
      hideLabel: "region",
    },
    {
      param: "exp",
      label: "Experience",
      group: "Game",
      options: EXPERIENCE,
      hideKey: "experience",
      hideLabel: "experience",
    },
    {
      param: "lf",
      label: "Looking for",
      group: "Game",
      options: LOOKING_FOR,
      hideKey: "looking_for",
      hideLabel: "looking-for list",
    },
    { param: "modes", label: "Plays", group: "Game", options: opts("modes") },
    {
      param: "enjoys",
      label: "Enjoys",
      group: "How they play",
      options: ENJOYS,
    },
    {
      param: "size",
      label: "Group size",
      group: "How they play",
      options: GROUP_SIZES,
    },
    {
      param: "voice",
      label: "Voice chat",
      group: "How they play",
      options: VOICE,
      hideKey: "voice",
      hideLabel: "voice chat preference",
    },
    {
      param: "comp",
      label: "Competitive or casual",
      group: "How they play",
      options: STYLE_BANDS.comp,
      hideKey: "play_style",
      hideLabel: "play style",
    },
    {
      param: "talk",
      label: "Quiet or talkative",
      group: "How they play",
      options: STYLE_BANDS.talk,
      hideKey: "play_style",
      hideLabel: "play style",
    },
    {
      param: "silly",
      label: "Serious or silly",
      group: "How they play",
      options: STYLE_BANDS.silly,
      hideKey: "play_style",
      hideLabel: "play style",
    },
    {
      param: "gender",
      label: "Gender",
      group: "About them",
      options: GENDER.filter((g) => g.value !== "undisclosed"),
      hideKey: "gender",
      hideLabel: "gender",
    },
    {
      param: "age",
      label: "Age range",
      group: "About them",
      options: AGE_BRACKETS,
      hideKey: "age_bracket",
      hideLabel: "age range",
    },
  ];
}

export type Filters = {
  /** Chosen values per filter param. Only valid choices survive parsing. */
  picks: Record<string, string[]>;
  q: string;
  country: string;
  state: string;
  alts: boolean;
  teach: boolean;
  learn: boolean;
  sort: (typeof SORTS)[number]["value"];
  shown: number;
};

type Params = Record<string, string | string[] | undefined>;
const many = (p: Params, key: string): string[] => {
  const v = p[key];
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
};
const one = (p: Params, key: string): string => many(p, key)[0] ?? "";
const tidy = (s: string, max: number) =>
  s.replace(/\s+/g, " ").trim().slice(0, max);

/** Read filters from the page address. Anything not on a list is dropped. */
export function parseFilters(params: Params, defs: FilterDef[]): Filters {
  const picks: Record<string, string[]> = {};
  for (const def of defs) {
    const allowed = new Set(def.options.map((o) => o.value));
    const chosen = [...new Set(many(params, def.param))].filter((v) =>
      allowed.has(v),
    );
    if (chosen.length) picks[def.param] = chosen;
  }
  const sort =
    SORTS.find((s) => s.value === one(params, "sort"))?.value ?? "full";
  const n = Number(one(params, "n"));
  const shown =
    Number.isInteger(n) && n > PAGE_SIZE ? Math.min(n, MAX_SHOWN) : PAGE_SIZE;
  return {
    picks,
    q: tidy(one(params, "q"), 40),
    country: tidy(one(params, "country"), 56),
    state: tidy(one(params, "state"), 56),
    alts: one(params, "alts") === "1",
    teach: one(params, "teach") === "1",
    learn: one(params, "learn") === "1",
    sort,
    shown,
  };
}

/** The filters as address parameters, optionally with changes applied. */
export function toQuery(f: Filters, change: Partial<Filters> = {}): string {
  const g = { ...f, ...change };
  const out = new URLSearchParams();
  if (g.q) out.set("q", g.q);
  for (const [param, values] of Object.entries(g.picks)) {
    for (const v of values) out.append(param, v);
  }
  if (g.alts) out.set("alts", "1");
  if (g.teach) out.set("teach", "1");
  if (g.learn) out.set("learn", "1");
  if (g.country) out.set("country", g.country);
  if (g.state) out.set("state", g.state);
  if (g.sort !== "full") out.set("sort", g.sort);
  if (g.shown > PAGE_SIZE) out.set("n", String(g.shown));
  const s = out.toString();
  return s ? `?${s}` : "";
}

export type ActiveChip = { label: string; href: string };

/** One removable chip per thing being filtered on. */
export function activeChips(
  f: Filters,
  defs: FilterDef[],
  path = "/discover",
): ActiveChip[] {
  const chips: ActiveChip[] = [];
  const without = (change: Partial<Filters>) =>
    path + toQuery({ ...f, shown: PAGE_SIZE }, change);
  if (f.q) chips.push({ label: `"${f.q}"`, href: without({ q: "" }) });
  for (const def of defs) {
    for (const v of f.picks[def.param] ?? []) {
      const rest = (f.picks[def.param] ?? []).filter((x) => x !== v);
      const picks = { ...f.picks };
      if (rest.length) picks[def.param] = rest;
      else delete picks[def.param];
      const label = def.options.find((o) => o.value === v)?.label ?? v;
      chips.push({ label: `${def.label}: ${label}`, href: without({ picks }) });
    }
  }
  if (f.alts)
    chips.push({ label: "Including alts", href: without({ alts: false }) });
  if (f.teach)
    chips.push({ label: "Willing to teach", href: without({ teach: false }) });
  if (f.learn)
    chips.push({
      label: "Looking for a mentor",
      href: without({ learn: false }),
    });
  if (f.country)
    chips.push({
      label: `Country: ${f.country}`,
      href: without({ country: "" }),
    });
  if (f.state)
    chips.push({ label: `State: ${f.state}`, href: without({ state: "" }) });
  return chips;
}

/** Plain-language names of hidden-able fields this search filters on. */
export function privacyNotes(f: Filters, defs: FilterDef[]): string[] {
  const notes = new Set<string>();
  for (const def of defs) {
    if (def.hideLabel && f.picks[def.param]?.length) notes.add(def.hideLabel);
  }
  if (f.country || f.state) notes.add("location");
  if (f.alts) notes.add("alts");
  return [...notes];
}
