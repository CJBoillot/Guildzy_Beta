import type { Role } from "@/db/schema";

export type Answers = Record<string, string | string[]>;

export type GameOption = { value: string; label: string; hidden: boolean };
export type GameField = {
  key: string;
  label: string;
  scope: "game" | "character";
  kind: "single" | "multi";
  required: boolean;
  options: GameOption[];
};
export type GameDef = {
  id: string;
  slug: string;
  name: string;
  fields: GameField[];
};

export type Character = {
  id: string;
  gameId: string;
  firstName: string;
  surname: string | null;
  isMain: boolean;
  details: Answers;
};

export type PlayerGame = {
  gameId: string;
  isMain: boolean;
  experience: string | null;
  lookingFor: string[];
  details: Answers;
};

export type Profile = {
  id: string;
  role: Role;
  displayName: string;
  handle: string;
  /** "preset:<key>", "custom:<version>" or nothing yet. */
  avatar: string | null;
  joinedAt: string;
  /** One of the AGE_BRACKETS values, picked by the player. */
  ageBracket: string | null;
  gender: string | null;
  style: { competitive: number; talkative: number; silly: number } | null;
  bio: string | null;
  pronouns: string | null;
  voice: string | null;
  discord: string | null;
  country: string | null;
  state: string | null;
  /** Only ever present for the owner. */
  postalCode: string | null;
  enjoys: string[];
  groupSizes: string[];
  mentorTeach: boolean | null;
  mentorLearn: boolean | null;
  hidden: string[];
  /** Keys of fields only friends can see. */
  friendsOnly: string[];
  /** Whether friends may see online status and last seen. */
  showOnline: boolean;
  completeness: number;
  games: PlayerGame[];
  characters: Character[];
};

/** How the viewer and the profile's owner stand with each other. */
export type Relation = {
  isFriend: boolean;
  /** A pending request the viewer sent. */
  sentRequestId: string | null;
  /** A pending request the owner sent to the viewer. */
  receivedRequest: { id: string; note: string | null } | null;
  blockedByMe: boolean;
  blockedMe: boolean;
};
