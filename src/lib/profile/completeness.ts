import type { Profile } from "./types";

/**
 * Profile completeness in three tiers. Tier 1 is what it takes to join, so a
 * joined player always has all of it. A field counts once it is filled in,
 * whether or not the player hides it from others. Alts are optional and are
 * not part of the score.
 */
export const TIER_POINTS = { t1: 30, t2: 45, t3: 25 } as const;

export type TierItem = { key: string; label: string; done: boolean };
export type Completeness = {
  percent: number;
  t1: { points: number; of: number; items: TierItem[] };
  t2: { points: number; of: number; items: TierItem[] };
  t3: { points: number; of: number; items: TierItem[] };
  /** The next thing to fill in, lowest tier first. */
  next: TierItem | null;
};

const filled = (v: string | null | undefined) => !!v && v.trim().length > 0;

export function completeness(profile: Profile): Completeness {
  const main = profile.games.find((g) => g.isMain) ?? profile.games[0];
  const mainCharacter = profile.characters.find(
    (c) => c.isMain && c.gameId === main?.gameId,
  );
  const modes = main?.details.modes;

  const t1: TierItem[] = [
    {
      key: "display_name",
      label: "Display name",
      done: filled(profile.displayName),
    },
    { key: "age", label: "Over 18", done: true },
    { key: "email", label: "Email", done: true },
    { key: "main_game", label: "Main game", done: !!main },
  ];
  const t2: TierItem[] = [
    {
      key: "main_character",
      label: "Add your main character",
      done: !!mainCharacter,
    },
    {
      key: "region",
      label: "Add your region",
      done: filled(main?.details.region as string),
    },
    {
      key: "experience",
      label: "Set your experience",
      done: filled(main?.experience),
    },
    {
      key: "looking_for",
      label: "Say what you are looking for",
      done: (main?.lookingFor.length ?? 0) > 0,
    },
    { key: "play_style", label: "Set your play style", done: !!profile.style },
    {
      key: "gender",
      label: "Answer the gender question",
      done: filled(profile.gender),
    },
    {
      key: "avatar",
      label: "Add a profile picture",
      done: filled(profile.avatar),
    },
    {
      key: "age_bracket",
      label: "Pick your age range",
      done: filled(profile.ageBracket),
    },
  ];
  const t3: TierItem[] = [
    { key: "bio", label: "Write a short bio", done: filled(profile.bio) },
    {
      key: "modes",
      label: "Say what you play",
      done: Array.isArray(modes) && modes.length > 0,
    },
    {
      key: "enjoys",
      label: "Pick what you enjoy",
      done: profile.enjoys.length > 0,
    },
    {
      key: "group_sizes",
      label: "Pick a group size",
      done: profile.groupSizes.length > 0,
    },
    {
      key: "mentoring",
      label: "Answer the mentoring questions",
      done: profile.mentorTeach !== null && profile.mentorLearn !== null,
    },
    {
      key: "voice",
      label: "Set your voice chat preference",
      done: filled(profile.voice),
    },
    {
      key: "pronouns",
      label: "Add your pronouns",
      done: filled(profile.pronouns),
    },
    {
      key: "discord",
      label: "Add your Discord handle",
      done: filled(profile.discord),
    },
  ];

  const score = (items: TierItem[], of: number) =>
    (items.filter((i) => i.done).length / items.length) * of;
  const p1 = score(t1, TIER_POINTS.t1);
  const p2 = score(t2, TIER_POINTS.t2);
  const p3 = score(t3, TIER_POINTS.t3);

  return {
    percent: Math.round(p1 + p2 + p3),
    t1: { points: Math.round(p1), of: TIER_POINTS.t1, items: t1 },
    t2: { points: Math.round(p2), of: TIER_POINTS.t2, items: t2 },
    t3: { points: Math.round(p3), of: TIER_POINTS.t3, items: t3 },
    next: [...t1, ...t2, ...t3].find((i) => !i.done) ?? null,
  };
}
