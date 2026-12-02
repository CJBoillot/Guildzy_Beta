/** Lists that are the same for every game. Per-game lists live in the database. */

export const EXPERIENCE = [
  {
    value: "beginner",
    label: "Beginner",
    hint: "New to the game, still learning the basics",
  },
  {
    value: "apprentice",
    label: "Apprentice",
    hint: "Knows the basics, learning my role",
  },
  {
    value: "journeyman",
    label: "Journeyman",
    hint: "Comfortable in most content",
  },
  {
    value: "artisan",
    label: "Artisan",
    hint: "Experienced, plays at a high level",
  },
  {
    value: "master",
    label: "Master",
    hint: "Knows the game deeply and could teach it",
  },
] as const;

export const LOOKING_FOR = [
  { value: "guild", label: "Guild" },
  { value: "raid_team", label: "Raid team" },
  { value: "casual_group", label: "Casual group" },
  { value: "duo", label: "Duo partner" },
] as const;

export const ENJOYS = [
  { value: "group_pve", label: "Group PvE" },
  { value: "pvp", label: "PvP" },
  { value: "story", label: "Story and questing" },
  { value: "crafting", label: "Crafting and economy" },
  { value: "exploring", label: "Exploring" },
  { value: "roleplay", label: "Roleplay" },
  { value: "competitive", label: "Competitive play" },
] as const;

export const GROUP_SIZES = [
  { value: "solo", label: "Solo" },
  { value: "duo", label: "Duo" },
  { value: "small", label: "Small group" },
  { value: "large", label: "Large group or guild" },
] as const;

export const VOICE = [
  { value: "always", label: "Always" },
  { value: "sometimes", label: "Sometimes" },
  { value: "never", label: "Never" },
] as const;

export const GENDER = [
  { value: "woman", label: "Woman" },
  { value: "man", label: "Man" },
  { value: "nonbinary", label: "Non-binary" },
  { value: "undisclosed", label: "Prefer not to say" },
] as const;

export const AGE_BRACKETS = [
  { value: "18-24", label: "18 to 24" },
  { value: "25-34", label: "25 to 34" },
  { value: "35-44", label: "35 to 44" },
  { value: "45-54", label: "45 to 54" },
  { value: "55+", label: "55 and over" },
] as const;

/** Fields a player can hide from other players, with their starting state. */
export const HIDEABLE = [
  { key: "gender", label: "Gender" },
  { key: "age_bracket", label: "Age bracket" },
  { key: "play_style", label: "Play style" },
  { key: "region", label: "Region" },
  { key: "experience", label: "Experience" },
  { key: "looking_for", label: "Looking for" },
  { key: "pronouns", label: "Pronouns" },
  { key: "discord", label: "Discord" },
  { key: "bio", label: "Bio" },
  { key: "voice", label: "Voice chat" },
  { key: "alts", label: "Alts" },
  { key: "location", label: "Location" },
] as const;

export type HideableKey = (typeof HIDEABLE)[number]["key"];

export function labelOf(
  list: readonly { value: string; label: string }[],
  value: string | null | undefined,
): string | null {
  return list.find((o) => o.value === value)?.label ?? null;
}

export function values(list: readonly { value: string }[]): string[] {
  return list.map((o) => o.value);
}
