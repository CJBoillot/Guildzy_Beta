import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  customType,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** Account roles. `super_admin` is the owner; `player` is everyone else. */
export const ROLES = ["player", "admin", "super_admin"] as const;
export type Role = (typeof ROLES)[number];

/**
 * Invite codes for the beta. An account can only be created with an unused
 * code or an invited email; the check runs on the server.
 *
 * `role` is the role the new account receives. Emails are stored lowercase.
 *
 * Row-level security is on with no policies, so nothing is readable through
 * Supabase's public data interface. The app reads through its own connection.
 */
export const invites = pgTable(
  "invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").unique(),
    email: text("email").unique(),
    role: text("role").$type<Role>().notNull().default("player"),
    maxUses: integer("max_uses").notNull().default(1),
    uses: integer("uses").notNull().default(0),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "invites_role_check",
      sql`${t.role} in ('player', 'admin', 'super_admin')`,
    ),
    check("invites_email_lowercase", sql`${t.email} = lower(${t.email})`),
  ],
).enableRLS();

/**
 * One row per account. `id` is the Supabase Auth user id. `role` here is the
 * single source of truth for admin access and is only ever read on the server.
 * Profile fields are added in Phase 1.
 */
export const players = pgTable(
  "players",
  {
    id: uuid("id").primaryKey(),
    email: text("email").notNull().unique(),
    role: text("role").$type<Role>().notNull().default("player"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),

    // Tier 1: required to join.
    displayName: text("display_name"),
    handle: text("handle").unique(),
    /** No longer collected; joining asks only "are you 18 or older?". */
    dateOfBirth: date("date_of_birth"),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
    joinedAt: timestamp("joined_at", { withTimezone: true }),

    // Tier 2: basics that help search.
    gender: text("gender"),
    /** A range the player picks. Exact age is never asked for. */
    ageBracket: text("age_bracket"),
    styleCompetitive: smallint("style_competitive"),
    styleTalkative: smallint("style_talkative"),
    styleSilly: smallint("style_silly"),

    // Tier 3: extras.
    bio: text("bio"),
    pronouns: text("pronouns"),
    voice: text("voice"),
    discord: text("discord"),
    enjoys: text("enjoys").array().notNull().default([]),
    groupSizes: text("group_sizes").array().notNull().default([]),
    mentorTeach: boolean("mentor_teach"),
    mentorLearn: boolean("mentor_learn"),

    // Where the player is. The postal code is never shown to other players.
    country: text("country"),
    state: text("state"),
    postalCode: text("postal_code"),

    /** Test profiles loaded from seeds/profiles.json; removable in one step. */
    isSeed: boolean("is_seed").notNull().default(false),

    /** Keys of fields only the player's friends can see. */
    friendsOnly: text("friends_only").array().notNull().default(["discord"]),
    /** Updated on ordinary page loads, at most every few minutes. */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    showOnline: boolean("show_online").notNull().default(true),
    /** "preset:<key>" for a free avatar, "custom:<version>" for an upload. */
    avatar: text("avatar"),

    /** Keys of fields the player hides from other players. */
    hidden: text("hidden")
      .array()
      .notNull()
      .default(["gender", "age_bracket", "pronouns"]),
    /** 0 to 100, recalculated on every save. Used to rank Discover. */
    completeness: smallint("completeness").notNull().default(0),
  },
  (t) => [
    check(
      "players_role_check",
      sql`${t.role} in ('player', 'admin', 'super_admin')`,
    ),
    check("players_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("players_handle_lowercase", sql`${t.handle} = lower(${t.handle})`),
  ],
).enableRLS();

/** The game catalog. One live game at launch. */
export const games = pgTable("games", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  status: text("status").notNull().default("draft"),
  sort: integer("sort").notNull().default(0),
}).enableRLS();

/**
 * A game's own fields. `scope` says whether the answer belongs to the player's
 * entry for the game or to one of their characters.
 */
export const gameFields = pgTable(
  "game_fields",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    label: text("label").notNull(),
    scope: text("scope").notNull(),
    kind: text("kind").notNull(),
    required: boolean("required").notNull().default(false),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [
    unique("game_fields_game_key").on(t.gameId, t.key),
    check("game_fields_scope_check", sql`${t.scope} in ('game', 'character')`),
    check("game_fields_kind_check", sql`${t.kind} in ('single', 'multi')`),
  ],
).enableRLS();

/** The choices for a game field. Hidden ones stay on profiles that use them. */
export const gameOptions = pgTable(
  "game_options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fieldId: uuid("field_id")
      .notNull()
      .references(() => gameFields.id, { onDelete: "cascade" }),
    value: text("value").notNull(),
    label: text("label").notNull(),
    sort: integer("sort").notNull().default(0),
    hidden: boolean("hidden").notNull().default(false),
  },
  (t) => [unique("game_options_field_value").on(t.fieldId, t.value)],
).enableRLS();

/** One row per player per game they play. */
export const playerGames = pgTable(
  "player_games",
  {
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id),
    isMain: boolean("is_main").notNull().default(false),
    experience: text("experience"),
    lookingFor: text("looking_for").array().notNull().default([]),
    /** Answers to the game's own game-scope fields, by field key. */
    details: jsonb("details")
      .$type<Record<string, string | string[]>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.playerId, t.gameId] }),
    uniqueIndex("player_games_one_main")
      .on(t.playerId)
      .where(sql`${t.isMain}`),
  ],
).enableRLS();

/** A player's characters in a game. One per game can be the main. */
export const characters = pgTable(
  "characters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id),
    firstName: text("first_name").notNull(),
    surname: text("surname"),
    isMain: boolean("is_main").notNull().default(false),
    /** Answers to the game's character-scope fields, by field key. */
    details: jsonb("details")
      .$type<Record<string, string | string[]>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("characters_one_main")
      .on(t.playerId, t.gameId)
      .where(sql`${t.isMain}`),
  ],
).enableRLS();

/** A request to be friends, with a short note. One pending request per pair. */
export const friendRequests = pgTable(
  "friend_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fromId: uuid("from_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    toId: uuid("to_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    note: text("note"),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "friend_requests_status_check",
      sql`${t.status} in ('pending', 'accepted', 'declined', 'cancelled')`,
    ),
    check("friend_requests_not_self", sql`${t.fromId} <> ${t.toId}`),
    uniqueIndex("friend_requests_one_pending")
      .on(
        sql`least(${t.fromId}, ${t.toId})`,
        sql`greatest(${t.fromId}, ${t.toId})`,
      )
      .where(sql`${t.status} = 'pending'`),
  ],
).enableRLS();

/**
 * Two friends, stored once with the smaller id first. The same row is their
 * conversation: each side's last-read time gives unread counts and "Seen".
 */
export const friendships = pgTable(
  "friendships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerA: uuid("player_a")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    playerB: uuid("player_b")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    aReadAt: timestamp("a_read_at", { withTimezone: true }),
    bReadAt: timestamp("b_read_at", { withTimezone: true }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  },
  (t) => [
    unique("friendships_pair").on(t.playerA, t.playerB),
    check("friendships_ordered", sql`${t.playerA} < ${t.playerB}`),
  ],
).enableRLS();

/** Text messages between two friends. */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    friendshipId: uuid("friendship_id")
      .notNull()
      .references(() => friendships.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "messages_body_length",
      sql`char_length(${t.body}) between 1 and 1000`,
    ),
  ],
).enableRLS();

/** Who has blocked whom. Either direction hides each from the other. */
export const blocks = pgTable(
  "blocks",
  {
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.blockerId, t.blockedId] })],
).enableRLS();

/** A report against a player, optionally about one message. */
export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    reportedId: uuid("reported_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    /** A copy of the message text, kept even if the message is deleted. */
    messageText: text("message_text"),
    reason: text("reason").notNull(),
    details: text("details"),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("reports_status_check", sql`${t.status} in ('open', 'resolved')`),
  ],
).enableRLS();

/**
 * An uploaded profile picture, already cropped to a small square by the
 * browser. Kept in the database: at a few kilobytes each they need no
 * separate file storage.
 */
export const playerPictures = pgTable(
  "player_pictures",
  {
    playerId: uuid("player_id")
      .primaryKey()
      .references(() => players.id, { onDelete: "cascade" }),
    image: bytea("image").notNull(),
    mime: text("mime").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("player_pictures_small", sql`octet_length(${t.image}) <= 120000`),
  ],
).enableRLS();

/** An emoji a friend has put on a message. One of each emoji per person. */
export const messageReactions = pgTable(
  "message_reactions",
  {
    messageId: uuid("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    playerId: uuid("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.messageId, t.playerId, t.emoji] })],
).enableRLS();
