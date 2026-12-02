ALTER TABLE "players" ADD COLUMN "country" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "state" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "postal_code" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "is_seed" boolean DEFAULT false NOT NULL;