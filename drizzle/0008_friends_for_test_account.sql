-- Five seed profiles become friends of the owner's ordinary test account,
-- so the Inbox and chat have something in them. They go when the seeds go.
INSERT INTO "friendships" ("player_a", "player_b")
SELECT least(me."id", s."id"), greatest(me."id", s."id")
FROM (SELECT "id" FROM "players" WHERE lower("email") = 'codipherus@gmail.com') me
CROSS JOIN LATERAL (
	SELECT "id" FROM "players"
	WHERE "is_seed" AND "joined_at" IS NOT NULL
	ORDER BY "completeness" DESC, "handle"
	LIMIT 5
) s
ON CONFLICT DO NOTHING;
