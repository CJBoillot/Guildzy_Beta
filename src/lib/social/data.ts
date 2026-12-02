import type postgres from "postgres";

type Sql = ReturnType<typeof postgres>;
type Db = Sql | postgres.TransactionSql;

export const REQUEST_NOTE_MAX = 280;
export const MESSAGE_MAX = 1000;
export const REQUESTS_PER_DAY = 20;
export const MESSAGES_PER_MINUTE = 30;
/** Requests nobody answers stop counting after this long. */
const REQUEST_LIFE = "14 days";
/** "Online" means seen this recently, if the player allows it to show. */
const ONLINE_WINDOW = "5 minutes";
export const PAGE_OF_MESSAGES = 50;
/** The reactions on offer. A fixed set keeps the picker small and the data clean. */
export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"] as const;

export const REPORT_REASONS = [
  { value: "harassment", label: "Harassment or abuse" },
  { value: "spam", label: "Spam or advertising" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "impersonation", label: "Pretending to be someone else" },
  { value: "other", label: "Something else" },
] as const;

const isUuid = (v: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);

export type RequestOutcome =
  "sent" | "accepted" | "already" | "friends" | "unavailable" | "limit";

/**
 * Ask someone to be friends. If they have already asked you, this accepts
 * theirs instead. Blocked pairs, in either direction, cannot reach each other.
 */
export async function sendFriendRequest(
  sql: Sql,
  fromId: string,
  toId: string,
  note: string | null,
): Promise<RequestOutcome> {
  if (fromId === toId || !isUuid(toId)) return "unavailable";
  return sql.begin(async (tx) => {
    const [state] = await tx<
      {
        joined: boolean;
        blocked: boolean;
        friends: boolean;
        mine: boolean;
        theirs: string | null;
        today: number;
      }[]
    >`
      select
        exists (select 1 from players where id = ${toId} and joined_at is not null) as joined,
        exists (select 1 from blocks where (blocker_id = ${fromId} and blocked_id = ${toId})
                                        or (blocker_id = ${toId} and blocked_id = ${fromId})) as blocked,
        exists (select 1 from friendships where player_a = least(${fromId}::uuid, ${toId}::uuid)
                                            and player_b = greatest(${fromId}::uuid, ${toId}::uuid)) as friends,
        exists (select 1 from friend_requests where from_id = ${fromId} and to_id = ${toId} and status = 'pending'
                  and created_at > now() - ${REQUEST_LIFE}::interval) as mine,
        (select id from friend_requests where from_id = ${toId} and to_id = ${fromId} and status = 'pending'
            and created_at > now() - ${REQUEST_LIFE}::interval limit 1) as theirs,
        (select count(*)::int from friend_requests where from_id = ${fromId}
            and created_at > now() - interval '1 day') as today
    `;
    if (!state.joined || state.blocked) return "unavailable";
    if (state.friends) return "friends";
    if (state.theirs) {
      await acceptIn(tx, state.theirs, fromId);
      return "accepted";
    }
    if (state.mine) return "already";
    if (state.today >= REQUESTS_PER_DAY) return "limit";
    // Clear any request between the two that ran out of time.
    await tx`
      update friend_requests set status = 'cancelled', responded_at = now()
      where status = 'pending'
        and least(from_id, to_id) = least(${fromId}::uuid, ${toId}::uuid)
        and greatest(from_id, to_id) = greatest(${fromId}::uuid, ${toId}::uuid)
    `;
    await tx`insert into friend_requests (from_id, to_id, note) values (${fromId}, ${toId}, ${note})`;
    return "sent";
  });
}

async function acceptIn(
  tx: Db,
  requestId: string,
  toId: string,
): Promise<boolean> {
  const [request] = await tx<{ from_id: string }[]>`
    update friend_requests set status = 'accepted', responded_at = now()
    where id = ${requestId} and to_id = ${toId} and status = 'pending'
    returning from_id
  `;
  if (!request) return false;
  await tx`
    insert into friendships (player_a, player_b)
    values (least(${request.from_id}::uuid, ${toId}::uuid), greatest(${request.from_id}::uuid, ${toId}::uuid))
    on conflict do nothing
  `;
  return true;
}

/** Accept or decline a request sent to you. A decline is silent. */
export async function answerFriendRequest(
  sql: Sql,
  requestId: string,
  me: string,
  accept: boolean,
): Promise<boolean> {
  if (!isUuid(requestId)) return false;
  if (accept) return sql.begin((tx) => acceptIn(tx, requestId, me));
  const rows = await sql`
    update friend_requests set status = 'declined', responded_at = now()
    where id = ${requestId} and to_id = ${me} and status = 'pending'
    returning id
  `;
  return rows.length > 0;
}

/** Take back a request you sent. */
export async function cancelFriendRequest(
  sql: Sql,
  requestId: string,
  me: string,
): Promise<boolean> {
  if (!isUuid(requestId)) return false;
  const rows = await sql`
    update friend_requests set status = 'cancelled', responded_at = now()
    where id = ${requestId} and from_id = ${me} and status = 'pending'
    returning id
  `;
  return rows.length > 0;
}

/** End a friendship. The conversation between the two goes with it. */
export async function unfriend(
  sql: Sql,
  me: string,
  otherId: string,
): Promise<void> {
  if (!isUuid(otherId)) return;
  await sql`
    delete from friendships
    where player_a = least(${me}::uuid, ${otherId}::uuid) and player_b = greatest(${me}::uuid, ${otherId}::uuid)
  `;
}

/** Block: ends any friendship and request, and hides each from the other. */
export async function blockPlayer(
  sql: Sql,
  me: string,
  otherId: string,
): Promise<void> {
  if (me === otherId || !isUuid(otherId)) return;
  await sql.begin(async (tx) => {
    await tx`insert into blocks (blocker_id, blocked_id) values (${me}, ${otherId}) on conflict do nothing`;
    await tx`
      delete from friendships
      where player_a = least(${me}::uuid, ${otherId}::uuid) and player_b = greatest(${me}::uuid, ${otherId}::uuid)
    `;
    await tx`
      update friend_requests set status = 'cancelled', responded_at = now()
      where status = 'pending'
        and least(from_id, to_id) = least(${me}::uuid, ${otherId}::uuid)
        and greatest(from_id, to_id) = greatest(${me}::uuid, ${otherId}::uuid)
    `;
  });
}

export async function unblockPlayer(
  sql: Sql,
  me: string,
  otherId: string,
): Promise<void> {
  if (!isUuid(otherId)) return;
  await sql`delete from blocks where blocker_id = ${me} and blocked_id = ${otherId}`;
}

/**
 * Report a player. If it is about a message, the text is copied into the
 * report, but only when that message really is theirs, in a chat with you.
 */
export async function reportPlayer(
  sql: Sql,
  me: string,
  otherId: string,
  reason: string,
  details: string | null,
  messageId: string | null,
): Promise<boolean> {
  if (me === otherId || !isUuid(otherId)) return false;
  if (!REPORT_REASONS.some((r) => r.value === reason)) return false;
  const message = messageId && isUuid(messageId) ? messageId : null;
  const rows = await sql`
    insert into reports (reporter_id, reported_id, reason, details, message_text)
    select ${me}, p.id, ${reason}, ${details},
      (select m.body from messages m
        join friendships f on f.id = m.friendship_id
        where m.id = ${message} and m.sender_id = p.id and ${me}::uuid in (f.player_a, f.player_b))
    from players p
    where p.id = ${otherId} and p.joined_at is not null
      and (select count(*) from reports where reporter_id = ${me} and created_at > now() - interval '1 day') < 20
    returning id
  `;
  return rows.length > 0;
}

export type Person = {
  id: string;
  handle: string;
  displayName: string;
  avatar: string | null;
};
export type InboxRequest = Person & {
  requestId: string;
  note: string | null;
  at: string;
};
export type InboxFriend = Person & {
  online: boolean;
  lastSeen: string | null;
  lastMessage: string | null;
  lastFromMe: boolean;
  lastAt: string | null;
  unread: number;
};
export type Inbox = {
  incoming: InboxRequest[];
  outgoing: InboxRequest[];
  friends: InboxFriend[];
  blocked: Person[];
};

/** Everything the Inbox shows. One statement. */
export async function loadInbox(sql: Sql, me: string): Promise<Inbox> {
  const [row] = await sql<
    {
      incoming: InboxRequest[];
      outgoing: InboxRequest[];
      friends: InboxFriend[];
      blocked: Person[];
    }[]
  >`
    select
      coalesce((select json_agg(json_build_object(
          'requestId', r.id, 'note', r.note, 'at', r.created_at,
          'id', p.id, 'handle', p.handle, 'displayName', p.display_name, 'avatar', p.avatar) order by r.created_at desc)
        from friend_requests r join players p on p.id = r.from_id
        where r.to_id = ${me} and r.status = 'pending' and r.created_at > now() - ${REQUEST_LIFE}::interval
      ), '[]'::json) as incoming,
      coalesce((select json_agg(json_build_object(
          'requestId', r.id, 'note', r.note, 'at', r.created_at,
          'id', p.id, 'handle', p.handle, 'displayName', p.display_name, 'avatar', p.avatar) order by r.created_at desc)
        from friend_requests r join players p on p.id = r.to_id
        where r.from_id = ${me} and r.status = 'pending' and r.created_at > now() - ${REQUEST_LIFE}::interval
      ), '[]'::json) as outgoing,
      coalesce((select json_agg(json_build_object(
          'id', p.id, 'handle', p.handle, 'displayName', p.display_name, 'avatar', p.avatar,
          'online', (p.show_online and p.last_seen_at > now() - ${ONLINE_WINDOW}::interval) is true,
          'lastSeen', case when p.show_online then p.last_seen_at end,
          'lastMessage', lm.body, 'lastFromMe', coalesce(lm.sender_id = ${me}, false), 'lastAt', lm.created_at,
          'unread', (select count(*) from messages m where m.friendship_id = f.id and m.sender_id <> ${me}
              and m.created_at > coalesce(case when f.player_a = ${me} then f.a_read_at else f.b_read_at end, 'epoch'))
        ) order by coalesce(lm.created_at, f.created_at) desc)
        from friendships f
        join players p on p.id = case when f.player_a = ${me} then f.player_b else f.player_a end
        left join lateral (
          select body, sender_id, created_at from messages m
          where m.friendship_id = f.id order by m.created_at desc limit 1
        ) lm on true
        where ${me}::uuid in (f.player_a, f.player_b)
      ), '[]'::json) as friends,
      coalesce((select json_agg(json_build_object(
          'id', p.id, 'handle', p.handle, 'displayName', p.display_name, 'avatar', p.avatar) order by b.created_at desc)
        from blocks b join players p on p.id = b.blocked_id
        where b.blocker_id = ${me}
      ), '[]'::json) as blocked
  `;
  return row;
}

export type Reaction = { emoji: string; count: number; mine: boolean };
export type ChatMessage = {
  id: string;
  mine: boolean;
  body: string;
  at: string;
  reactions: Reaction[];
};
export type Conversation = {
  friendshipId: string;
  friend: Person & {
    online: boolean;
    lastSeen: string | null;
    /** Name of their main character in their main game, if they have one. */
    mainCharacter: string | null;
  };
  messages: ChatMessage[];
  /** When the friend last read the chat; drives "Seen". */
  friendReadAt: string | null;
  hasEarlier: boolean;
};

/** A chat with one friend, newest messages last. Null unless you are friends. */
export async function loadConversation(
  sql: Sql,
  me: string,
  handle: string,
  shown = PAGE_OF_MESSAGES,
): Promise<Conversation | null> {
  const take = Math.min(Math.max(shown, PAGE_OF_MESSAGES), 500);
  const [row] = await sql<
    {
      friendship_id: string;
      id: string;
      handle: string;
      display_name: string;
      avatar: string | null;
      main_character: string | null;
      online: boolean;
      last_seen: string | null;
      friend_read_at: string | null;
      messages: ChatMessage[];
      total: number;
    }[]
  >`
    select f.id as friendship_id, p.id, p.handle, p.display_name, p.avatar,
      (select c.first_name || coalesce(' ' || c.surname, '')
        from characters c
        join player_games pg on pg.player_id = c.player_id and pg.game_id = c.game_id and pg.is_main
        where c.player_id = p.id and c.is_main limit 1) as main_character,
      (p.show_online and p.last_seen_at > now() - ${ONLINE_WINDOW}::interval) is true as online,
      case when p.show_online then p.last_seen_at end as last_seen,
      case when f.player_a = ${me} then f.b_read_at else f.a_read_at end as friend_read_at,
      (select count(*)::int from messages m where m.friendship_id = f.id) as total,
      coalesce((select json_agg(x order by x.at) from (
        select m.id, m.sender_id = ${me} as mine, m.body, m.created_at as at,
          coalesce((select json_agg(json_build_object('emoji', r.emoji, 'count', r.n, 'mine', r.mine) order by r.first)
            from (select emoji, count(*)::int as n, bool_or(player_id = ${me}) as mine, min(created_at) as first
                  from message_reactions where message_id = m.id group by emoji) r), '[]'::json) as reactions
        from messages m where m.friendship_id = f.id
        order by m.created_at desc limit ${take}
      ) x), '[]'::json) as messages
    from players p
    join friendships f on f.player_a = least(${me}::uuid, p.id) and f.player_b = greatest(${me}::uuid, p.id)
    where p.handle = ${handle} and p.joined_at is not null
  `;
  if (!row) return null;
  return {
    friendshipId: row.friendship_id,
    friend: {
      id: row.id,
      handle: row.handle,
      displayName: row.display_name,
      avatar: row.avatar,
      mainCharacter: row.main_character,
      online: row.online,
      lastSeen: row.last_seen,
    },
    messages: row.messages,
    friendReadAt: row.friend_read_at,
    hasEarlier: row.total > row.messages.length,
  };
}

/** Note that you have read a chat up to now. */
export async function markRead(
  sql: Sql,
  friendshipId: string,
  me: string,
): Promise<void> {
  await sql`
    update friendships set
      a_read_at = case when player_a = ${me} then now() else a_read_at end,
      b_read_at = case when player_b = ${me} then now() else b_read_at end
    where id = ${friendshipId} and ${me}::uuid in (player_a, player_b)
  `;
}

export type SendOutcome = "sent" | "not_friends" | "too_fast" | "empty";

/** Send a message to a friend. Only works while the friendship exists. */
export async function sendMessage(
  sql: Sql,
  me: string,
  friendshipId: string,
  raw: string,
): Promise<SendOutcome> {
  const body = raw.replace(/\r\n/g, "\n").trim().slice(0, MESSAGE_MAX);
  if (!body) return "empty";
  if (!isUuid(friendshipId)) return "not_friends";
  const rows = await sql<{ ok: boolean; fast: boolean }[]>`
    with f as (
      select id from friendships where id = ${friendshipId} and ${me}::uuid in (player_a, player_b)
    ),
    recent as (
      select count(*) as n from messages where sender_id = ${me} and created_at > now() - interval '1 minute'
    ),
    added as (
      insert into messages (friendship_id, sender_id, body)
      select f.id, ${me}, ${body} from f, recent where recent.n < ${MESSAGES_PER_MINUTE}
      returning friendship_id
    ),
    touched as (
      update friendships set last_message_at = now(),
        a_read_at = case when player_a = ${me} then now() else a_read_at end,
        b_read_at = case when player_b = ${me} then now() else b_read_at end
      where id in (select friendship_id from added)
      returning id
    )
    select exists (select 1 from f) as ok, (select n from recent) >= ${MESSAGES_PER_MINUTE} as fast
  `;
  if (!rows[0].ok) return "not_friends";
  return rows[0].fast ? "too_fast" : "sent";
}

/**
 * Put an emoji on a message, or take yours off again. Only the two friends
 * in the chat can react, and only with the emoji on offer.
 */
export async function toggleReaction(
  sql: Sql,
  me: string,
  messageId: string,
  emoji: string,
): Promise<boolean> {
  if (!isUuid(messageId) || !(REACTIONS as readonly string[]).includes(emoji))
    return false;
  const [allowed] = await sql`
    select 1 from messages m join friendships f on f.id = m.friendship_id
    where m.id = ${messageId} and ${me}::uuid in (f.player_a, f.player_b)
  `;
  if (!allowed) return false;
  const removed = await sql`
    delete from message_reactions
    where message_id = ${messageId} and player_id = ${me} and emoji = ${emoji}
    returning 1
  `;
  if (removed.length === 0) {
    await sql`
      insert into message_reactions (message_id, player_id, emoji)
      values (${messageId}, ${me}, ${emoji}) on conflict do nothing
    `;
  }
  return true;
}

export type Report = {
  id: string;
  at: string;
  reason: string;
  details: string | null;
  messageText: string | null;
  status: string;
  reporter: string;
  reported: string;
  reportedHandle: string;
};

/** Open reports first, for the admin queue. */
export async function loadReports(sql: Sql): Promise<Report[]> {
  return sql<Report[]>`
    select r.id, r.created_at as at, r.reason, r.details, r.message_text as "messageText", r.status,
      a.display_name as reporter, b.display_name as reported, b.handle as "reportedHandle"
    from reports r
    join players a on a.id = r.reporter_id
    join players b on b.id = r.reported_id
    order by (r.status = 'open') desc, r.created_at desc
    limit 100
  `;
}

export async function resolveReport(sql: Sql, id: string): Promise<void> {
  if (!isUuid(id)) return;
  await sql`update reports set status = 'resolved' where id = ${id}`;
}
