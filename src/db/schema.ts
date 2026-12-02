import { sql } from "drizzle-orm";
import {
  check,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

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
  },
  (t) => [
    check(
      "players_role_check",
      sql`${t.role} in ('player', 'admin', 'super_admin')`,
    ),
    check("players_email_lowercase", sql`${t.email} = lower(${t.email})`),
  ],
).enableRLS();
