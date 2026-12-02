CREATE TABLE "players" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"role" text DEFAULT 'player' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "players_email_unique" UNIQUE("email"),
	CONSTRAINT "players_role_check" CHECK ("players"."role" in ('player', 'admin', 'super_admin')),
	CONSTRAINT "players_email_lowercase" CHECK ("players"."email" = lower("players"."email"))
);
--> statement-breakpoint
ALTER TABLE "players" ENABLE ROW LEVEL SECURITY;