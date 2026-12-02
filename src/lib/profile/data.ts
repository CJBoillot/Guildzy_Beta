import type postgres from "postgres";
import type { Role } from "@/db/schema";
import { completeness } from "./completeness";
import type {
  Answers,
  Character,
  GameDef,
  PlayerGame,
  Profile,
  Relation,
} from "./types";

type Sql = ReturnType<typeof postgres>;

/** Every live game with its fields and choices. One query. */
export async function loadGames(sql: Sql): Promise<GameDef[]> {
  const rows = await sql<
    { id: string; slug: string; name: string; fields: GameDef["fields"] }[]
  >`
    select g.id, g.slug, g.name,
      coalesce((
        select json_agg(json_build_object(
          'key', f.key, 'label', f.label, 'scope', f.scope, 'kind', f.kind,
          'required', f.required,
          'options', coalesce((
            select json_agg(json_build_object(
              'value', o.value, 'label', o.label, 'hidden', o.hidden
            ) order by o.sort, o.label)
            from game_options o where o.field_id = f.id
          ), '[]'::json)
        ) order by f.sort, f.label)
        from game_fields f where f.game_id = g.id
      ), '[]'::json) as fields
    from games g
    where g.status = 'live'
    order by g.sort, g.name
  `;
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    fields: r.fields,
  }));
}

type Row = {
  id: string;
  role: Role;
  display_name: string;
  avatar: string | null;
  handle: string;
  joined_at: Date;
  age_bracket: string | null;
  gender: string | null;
  style_competitive: number | null;
  style_talkative: number | null;
  style_silly: number | null;
  bio: string | null;
  pronouns: string | null;
  voice: string | null;
  discord: string | null;
  country: string | null;
  state: string | null;
  postal_code: string | null;
  enjoys: string[];
  group_sizes: string[];
  mentor_teach: boolean | null;
  mentor_learn: boolean | null;
  hidden: string[];
  friends_only: string[];
  show_online: boolean;
  completeness: number;
  rel_friend?: boolean;
  rel_sent?: string | null;
  rel_received?: { id: string; note: string | null } | null;
  rel_blocked_by_me?: boolean;
  rel_blocked_me?: boolean;
  games: {
    game_id: string;
    is_main: boolean;
    experience: string | null;
    looking_for: string[];
    details: Answers;
  }[];
  characters: {
    id: string;
    game_id: string;
    first_name: string;
    surname: string | null;
    is_main: boolean;
    details: Answers;
  }[];
};

function toProfile(r: Row): Profile {
  const style =
    r.style_competitive !== null &&
    r.style_talkative !== null &&
    r.style_silly !== null
      ? {
          competitive: r.style_competitive,
          talkative: r.style_talkative,
          silly: r.style_silly,
        }
      : null;
  const games: PlayerGame[] = r.games.map((g) => ({
    gameId: g.game_id,
    isMain: g.is_main,
    experience: g.experience,
    lookingFor: g.looking_for ?? [],
    details: g.details ?? {},
  }));
  const characters: Character[] = r.characters.map((c) => ({
    id: c.id,
    gameId: c.game_id,
    firstName: c.first_name,
    surname: c.surname,
    isMain: c.is_main,
    details: c.details ?? {},
  }));
  return {
    id: r.id,
    role: r.role,
    displayName: r.display_name,
    avatar: r.avatar,
    handle: r.handle,
    joinedAt: new Date(r.joined_at).toISOString(),
    ageBracket: r.age_bracket,
    gender: r.gender,
    style,
    bio: r.bio,
    pronouns: r.pronouns,
    voice: r.voice,
    discord: r.discord,
    country: r.country,
    state: r.state,
    postalCode: r.postal_code,
    enjoys: r.enjoys,
    groupSizes: r.group_sizes,
    mentorTeach: r.mentor_teach,
    mentorLearn: r.mentor_learn,
    hidden: r.hidden,
    friendsOnly: r.friends_only,
    showOnline: r.show_online,
    completeness: r.completeness,
    games,
    characters,
  };
}

/** A joined player's whole profile, by id or by handle. One query. */
export async function loadProfile(
  sql: Sql,
  by: { id: string } | { handle: string },
): Promise<Profile | null> {
  return (await loadProfileAs(sql, by, null))?.profile ?? null;
}

/**
 * The same, plus how a viewer stands with that player: friends, a request
 * either way, or a block either way. Still one query.
 */
export async function loadProfileAs(
  sql: Sql,
  by: { id: string } | { handle: string },
  viewerId: string | null,
): Promise<{ profile: Profile; relation: Relation } | null> {
  const relation = viewerId
    ? sql`,
      exists (select 1 from friendships where player_a = least(${viewerId}::uuid, p.id)
                                          and player_b = greatest(${viewerId}::uuid, p.id)) as rel_friend,
      (select id from friend_requests where from_id = ${viewerId} and to_id = p.id
          and status = 'pending' and created_at > now() - interval '14 days' limit 1) as rel_sent,
      (select json_build_object('id', id, 'note', note) from friend_requests
        where from_id = p.id and to_id = ${viewerId}
          and status = 'pending' and created_at > now() - interval '14 days' limit 1) as rel_received,
      exists (select 1 from blocks where blocker_id = ${viewerId} and blocked_id = p.id) as rel_blocked_by_me,
      exists (select 1 from blocks where blocker_id = p.id and blocked_id = ${viewerId}) as rel_blocked_me`
    : sql``;
  const where =
    "id" in by ? sql`p.id = ${by.id}` : sql`p.handle = ${by.handle}`;
  const rows = await sql<Row[]>`
    select p.id, p.role, p.display_name, p.handle, p.avatar, p.joined_at,
      p.age_bracket, p.gender,
      p.style_competitive, p.style_talkative, p.style_silly,
      p.bio, p.pronouns, p.voice, p.discord, p.country, p.state, p.postal_code,
      p.enjoys, p.group_sizes,
      p.mentor_teach, p.mentor_learn, p.hidden, p.friends_only, p.show_online, p.completeness,
      coalesce((
        select json_agg(json_build_object(
          'game_id', pg.game_id, 'is_main', pg.is_main, 'experience', pg.experience,
          'looking_for', pg.looking_for, 'details', pg.details
        ) order by pg.is_main desc, pg.created_at)
        from player_games pg where pg.player_id = p.id
      ), '[]'::json) as games,
      coalesce((
        select json_agg(json_build_object(
          'id', c.id, 'game_id', c.game_id, 'first_name', c.first_name,
          'surname', c.surname, 'is_main', c.is_main, 'details', c.details
        ) order by c.is_main desc, c.created_at)
        from characters c where c.player_id = p.id
      ), '[]'::json) as characters
      ${relation}
    from players p
    where ${where} and p.joined_at is not null
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    profile: toProfile(row),
    relation: {
      isFriend: row.rel_friend === true,
      sentRequestId: row.rel_sent ?? null,
      receivedRequest: row.rel_received ?? null,
      blockedByMe: row.rel_blocked_by_me === true,
      blockedMe: row.rel_blocked_me === true,
    },
  };
}

/** Recalculate and store completeness after any change to a profile. */
export async function refreshCompleteness(
  sql: Sql,
  playerId: string,
): Promise<number> {
  const profile = await loadProfile(sql, { id: playerId });
  if (!profile) return 0;
  const { percent } = completeness(profile);
  await sql`update players set completeness = ${percent} where id = ${playerId}`;
  return percent;
}
