CREATE TABLE "characters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"first_name" text NOT NULL,
	"surname" text,
	"is_main" boolean DEFAULT false NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "characters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "game_fields" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"game_id" uuid NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"scope" text NOT NULL,
	"kind" text NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "game_fields_game_key" UNIQUE("game_id","key"),
	CONSTRAINT "game_fields_scope_check" CHECK ("game_fields"."scope" in ('game', 'character')),
	CONSTRAINT "game_fields_kind_check" CHECK ("game_fields"."kind" in ('single', 'multi'))
);
--> statement-breakpoint
ALTER TABLE "game_fields" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "game_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"field_id" uuid NOT NULL,
	"value" text NOT NULL,
	"label" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	CONSTRAINT "game_options_field_value" UNIQUE("field_id","value")
);
--> statement-breakpoint
ALTER TABLE "game_options" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "games_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "games" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "player_games" (
	"player_id" uuid NOT NULL,
	"game_id" uuid NOT NULL,
	"is_main" boolean DEFAULT false NOT NULL,
	"experience" text,
	"looking_for" text[] DEFAULT '{}' NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_games_player_id_game_id_pk" PRIMARY KEY("player_id","game_id")
);
--> statement-breakpoint
ALTER TABLE "player_games" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "handle" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "date_of_birth" date;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "terms_accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "joined_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "gender" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "style_competitive" smallint;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "style_talkative" smallint;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "style_silly" smallint;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "bio" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "pronouns" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "voice" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "discord" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "enjoys" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "group_sizes" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "mentor_teach" boolean;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "mentor_learn" boolean;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "hidden" text[] DEFAULT '{"gender","age_bracket","pronouns","discord"}' NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "completeness" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "characters" ADD CONSTRAINT "characters_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_fields" ADD CONSTRAINT "game_fields_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_options" ADD CONSTRAINT "game_options_field_id_game_fields_id_fk" FOREIGN KEY ("field_id") REFERENCES "game_fields"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_games" ADD CONSTRAINT "player_games_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_games" ADD CONSTRAINT "player_games_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "characters_one_main" ON "characters" USING btree ("player_id","game_id") WHERE "characters"."is_main";--> statement-breakpoint
CREATE UNIQUE INDEX "player_games_one_main" ON "player_games" USING btree ("player_id") WHERE "player_games"."is_main";--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_handle_unique" UNIQUE("handle");--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_handle_lowercase" CHECK ("players"."handle" = lower("players"."handle"));--> statement-breakpoint
-- World of Warcraft: Forever and its lists. These are a first draft (Dec 2 2026),
-- to be confirmed by the owner and then edited from the admin screen.
INSERT INTO "games" ("slug", "name", "status", "sort") VALUES ('wow-forever', 'World of Warcraft: Forever', 'live', 0)
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "game_fields" ("game_id", "key", "label", "scope", "kind", "required", "sort")
SELECT g."id", f."key", f."label", f."scope", f."kind", f."required", f."sort"
FROM "games" g, (VALUES
	('region', 'Region', 'game', 'single', false, 0),
	('modes', 'What I play here', 'game', 'multi', false, 1),
	('class', 'Class', 'character', 'single', true, 0),
	('role', 'Role', 'character', 'multi', true, 1),
	('faction', 'Faction', 'character', 'single', true, 2),
	('ruleset', 'Ruleset', 'character', 'single', true, 3)
) AS f("key", "label", "scope", "kind", "required", "sort")
WHERE g."slug" = 'wow-forever'
ON CONFLICT ("game_id", "key") DO NOTHING;
--> statement-breakpoint
INSERT INTO "game_options" ("field_id", "value", "label", "sort")
SELECT gf."id", o."value", o."label", o."sort"
FROM "game_fields" gf
JOIN "games" g ON g."id" = gf."game_id" AND g."slug" = 'wow-forever'
JOIN (VALUES
	('region', 'us', 'Americas', 0),
	('region', 'eu', 'Europe', 1),
	('modes', 'questing', 'Questing and leveling', 0),
	('modes', 'dungeons', 'Dungeons', 1),
	('modes', 'raids', 'Raids', 2),
	('modes', 'pvp', 'PvP', 3),
	('modes', 'professions', 'Professions and economy', 4),
	('modes', 'roleplay', 'Roleplay', 5),
	('class', 'warrior', 'Warrior', 0),
	('class', 'paladin', 'Paladin', 1),
	('class', 'hunter', 'Hunter', 2),
	('class', 'rogue', 'Rogue', 3),
	('class', 'priest', 'Priest', 4),
	('class', 'shaman', 'Shaman', 5),
	('class', 'mage', 'Mage', 6),
	('class', 'warlock', 'Warlock', 7),
	('class', 'druid', 'Druid', 8),
	('role', 'tank', 'Tank', 0),
	('role', 'healer', 'Healer', 1),
	('role', 'damage', 'Damage', 2),
	('faction', 'alliance', 'Alliance', 0),
	('faction', 'horde', 'Horde', 1),
	('ruleset', 'normal', 'Normal', 0),
	('ruleset', 'pvp', 'PvP', 1),
	('ruleset', 'rp', 'RP', 2),
	('ruleset', 'rp-pvp', 'RP-PvP', 3)
) AS o("key", "value", "label", "sort") ON o."key" = gf."key"
ON CONFLICT ("field_id", "value") DO NOTHING;
