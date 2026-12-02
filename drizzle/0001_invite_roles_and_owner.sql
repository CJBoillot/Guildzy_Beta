ALTER TABLE "invites" ADD COLUMN "role" text DEFAULT 'player' NOT NULL;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_role_check" CHECK ("invites"."role" in ('player', 'admin', 'super_admin'));--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_email_lowercase" CHECK ("invites"."email" = lower("invites"."email"));--> statement-breakpoint
-- The owner's two accounts (Cody, Dec 2 2026): one super admin, one ordinary player.
INSERT INTO "invites" ("email", "role", "note") VALUES
	('boillot.cody@gmail.com', 'super_admin', 'Owner account'),
	('codipherus@gmail.com', 'player', 'Owner''s ordinary test account')
ON CONFLICT ("email") DO UPDATE SET "role" = EXCLUDED."role", "note" = EXCLUDED."note";
