CREATE TABLE "player_pictures" (
	"player_id" uuid PRIMARY KEY NOT NULL,
	"image" "bytea" NOT NULL,
	"mime" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_pictures_small" CHECK (octet_length("player_pictures"."image") <= 120000)
);
--> statement-breakpoint
ALTER TABLE "player_pictures" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "avatar" text;--> statement-breakpoint
ALTER TABLE "player_pictures" ADD CONSTRAINT "player_pictures_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Seed profiles each get one of the free avatars, so lists look lived-in.
UPDATE "players" SET "avatar" = 'preset:' || (ARRAY['knight','chieftain','frost-mage','priest','ranger','paladin','dark-elf','archer','sorcerer','elder','dwarf','shieldmaiden','shaman','orc','tinkerer','sentinel','automaton','android','rogue','lich','cat','wolf','dragonkin','dryad','cavalier'])[1 + abs(hashtext("handle")) % 25]
WHERE "is_seed" AND "avatar" IS NULL;
