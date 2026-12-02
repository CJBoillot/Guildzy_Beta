import type postgres from "postgres";
import type { Answers } from "@/lib/profile/types";
import type { Filters } from "./filters";

type Sql = ReturnType<typeof postgres>;
type Fragment = ReturnType<Sql>;

export type ResultCard = {
  id: string;
  avatar: string | null;
  handle: string;
  displayName: string;
  completeness: number;
  gameId: string | null;
  /** The character that matched: the main, or an alt when alts are included. */
  character: {
    firstName: string;
    surname: string | null;
    isMain: boolean;
    details: Answers;
  } | null;
  experience: string | null;
  lookingFor: string[];
  region: string | null;
  state: string | null;
  country: string | null;
};

export type SearchResult = {
  total: number;
  cards: ResultCard[];
  /** Countries that at least one player shows publicly, for the country list. */
  countries: string[];
};

const BAND: Record<string, [number, number]> = {
  low: [0, 35],
  mid: [36, 64],
  high: [65, 100],
};
const likeText = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;

/**
 * Search joined players. One statement.
 *
 * Within one filter, any choice matches; across filters, all must match.
 * The four character filters must all match the same character.
 *
 * Privacy: a filter on a field never finds a player who hides that field,
 * because appearing in the results would reveal it. The cards returned carry
 * only values the player shows.
 */
export async function searchPlayers(
  sql: Sql,
  viewerId: string,
  f: Filters,
): Promise<SearchResult> {
  const pick = (param: string) => f.picks[param] ?? [];
  // Shown to everyone: neither hidden nor kept for friends.
  const shows = (key: string): Fragment =>
    sql`not (${key} = any(p.hidden) or ${key} = any(p.friends_only))`;
  const where: Fragment[] = [
    sql`p.joined_at is not null`,
    sql`p.id <> ${viewerId}`,
    // A block in either direction hides each player from the other.
    sql`not exists (
      select 1 from blocks b
      where (b.blocker_id = ${viewerId} and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = ${viewerId})
    )`,
  ];

  // Character: class, role, faction and ruleset, all on one character.
  const cls = pick("cls");
  const role = pick("role");
  const faction = pick("faction");
  const ruleset = pick("ruleset");
  const characterFiltered =
    cls.length + role.length + faction.length + ruleset.length > 0;
  const characterMatch: Fragment[] = [
    f.alts ? sql`(c.is_main or ${shows("alts")})` : sql`c.is_main`,
  ];
  if (cls.length) characterMatch.push(sql`c.details->>'class' = any(${cls})`);
  if (role.length) characterMatch.push(sql`c.details->'role' ?| ${role}`);
  if (faction.length)
    characterMatch.push(sql`c.details->>'faction' = any(${faction})`);
  if (ruleset.length)
    characterMatch.push(sql`c.details->>'ruleset' = any(${ruleset})`);
  const characterWhere = characterMatch.reduce((a, b) => sql`${a} and ${b}`);

  // Game.
  if (pick("region").length)
    where.push(
      sql`${shows("region")} and pg.details->>'region' = any(${pick("region")})`,
    );
  if (pick("exp").length)
    where.push(
      sql`${shows("experience")} and pg.experience = any(${pick("exp")})`,
    );
  if (pick("lf").length)
    where.push(
      sql`${shows("looking_for")} and pg.looking_for && ${pick("lf")}`,
    );
  if (pick("modes").length)
    where.push(sql`pg.details->'modes' ?| ${pick("modes")}`);

  // How they play.
  if (pick("enjoys").length) where.push(sql`p.enjoys && ${pick("enjoys")}`);
  if (pick("size").length) where.push(sql`p.group_sizes && ${pick("size")}`);
  if (pick("voice").length)
    where.push(sql`${shows("voice")} and p.voice = any(${pick("voice")})`);
  if (f.teach) where.push(sql`p.mentor_teach is true`);
  if (f.learn) where.push(sql`p.mentor_learn is true`);
  for (const [param, column] of [
    ["comp", sql`p.style_competitive`],
    ["talk", sql`p.style_talkative`],
    ["silly", sql`p.style_silly`],
  ] as const) {
    const bands = pick(param);
    if (!bands.length) continue;
    const any = bands
      .map((b) => sql`${column} between ${BAND[b][0]} and ${BAND[b][1]}`)
      .reduce((a, b) => sql`${a} or ${b}`);
    where.push(sql`${shows("play_style")} and (${any})`);
  }

  // About them.
  if (pick("gender").length)
    where.push(sql`${shows("gender")} and p.gender = any(${pick("gender")})`);
  if (pick("age").length)
    where.push(
      sql`${shows("age_bracket")} and p.age_bracket = any(${pick("age")})`,
    );
  if (f.country)
    where.push(
      sql`${shows("location")} and lower(p.country) = lower(${f.country})`,
    );
  if (f.state)
    where.push(
      sql`${shows("location")} and p.state ilike ${likeText(f.state)}`,
    );

  // Free text: names, handles, character names, and bios that are shown.
  if (f.q) {
    const like = likeText(f.q);
    where.push(sql`(
      p.display_name ilike ${like} or p.handle ilike ${like}
      or (${shows("bio")} and p.bio ilike ${like})
      or exists (
        select 1 from characters cq
        where cq.player_id = p.id and (cq.is_main or ${shows("alts")})
          and (cq.first_name || ' ' || coalesce(cq.surname, '')) ilike ${like}
      )
    )`);
  }
  if (characterFiltered) where.push(sql`m.first_name is not null`);

  const order =
    f.sort === "new"
      ? sql`p.joined_at desc`
      : f.sort === "name"
        ? sql`lower(p.display_name), p.joined_at`
        : sql`p.completeness desc, p.joined_at`;

  type Row = {
    countries: string[];
    id: string;
    avatar: string | null;
    handle: string | null;
    display_name: string;
    completeness: number;
    total: number;
    game_id: string | null;
    first_name: string | null;
    surname: string | null;
    is_main: boolean | null;
    details: Answers | null;
    experience: string | null;
    looking_for: string[] | null;
    region: string | null;
    state: string | null;
    country: string | null;
  };
  const rows = await sql<Row[]>`
    with facets as (
      select coalesce(json_agg(distinct country order by country), '[]'::json) as countries
      from players
      where joined_at is not null and country is not null and not ('location' = any(hidden) or 'location' = any(friends_only))
    ),
    found as (
      select p.id, p.avatar, p.handle, p.display_name, p.completeness, count(*) over ()::int as total,
        pg.game_id, m.first_name, m.surname, m.is_main, m.details,
        case when ${shows("experience")} then pg.experience end as experience,
        case when ${shows("looking_for")} then pg.looking_for end as looking_for,
        case when ${shows("region")} then pg.details->>'region' end as region,
        case when ${shows("location")} then p.state end as state,
        case when ${shows("location")} then p.country end as country,
        row_number() over (order by ${order}) as pos
      from players p
      left join player_games pg on pg.player_id = p.id and pg.is_main
      left join lateral (
        select c.first_name, c.surname, c.is_main, c.details
        from characters c
        where c.player_id = p.id and c.game_id = pg.game_id and ${characterWhere}
        order by c.is_main desc, c.created_at
        limit 1
      ) m on true
      where ${where.reduce((a, b) => sql`${a} and ${b}`)}
      order by ${order}
      limit ${f.shown}
    )
    select facets.countries, found.*
    from facets left join found on true
    order by found.pos
  `;

  const cards: ResultCard[] = rows
    .filter((r) => r.handle !== null)
    .map((r) => ({
      id: r.id,
      avatar: r.avatar,
      handle: r.handle as string,
      displayName: r.display_name,
      completeness: r.completeness,
      gameId: r.game_id,
      character: r.first_name
        ? {
            firstName: r.first_name,
            surname: r.surname,
            isMain: r.is_main === true,
            details: r.details ?? {},
          }
        : null,
      experience: r.experience,
      lookingFor: r.looking_for ?? [],
      region: r.region,
      state: r.state,
      country: r.country,
    }));
  return {
    total: rows[0]?.total ?? 0,
    cards,
    countries: (rows[0]?.countries ?? []) as string[],
  };
}
