import { pgTable, text, timestamp, uuid, integer } from "drizzle-orm/pg-core";

/**
 * Invite codes for the beta. An account can only be created with an unused
 * code or an invited email; the check runs on the server.
 *
 * Row-level security is on with no policies, so nothing is readable through
 * Supabase's public data interface. The app reads through its own connection.
 */
export const invites = pgTable("invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").unique(),
  email: text("email").unique(),
  maxUses: integer("max_uses").notNull().default(1),
  uses: integer("uses").notNull().default(0),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}).enableRLS();
