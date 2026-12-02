import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { findAccount } from "@/lib/accounts";
import { filterDefs, parseFilters } from "@/lib/discover/filters";
import { searchPlayers } from "@/lib/discover/search";
import { loadProfileAs } from "@/lib/profile/data";
import {
  MESSAGES_PER_MINUTE,
  answerFriendRequest,
  blockPlayer,
  cancelFriendRequest,
  loadConversation,
  loadInbox,
  loadReports,
  markRead,
  reportPlayer,
  resolveReport,
  sendFriendRequest,
  sendMessage,
  toggleReaction,
  unblockPlayer,
  unfriend,
} from "@/lib/social/data";

const url = process.env.TEST_DATABASE_URL;
const sql = url ? postgres(url, { prepare: false, max: 1 }) : null;
const tag = `s${Date.now()}`;
const defs = filterDefs(undefined);

async function member(name: string) {
  const id: string = randomUUID();
  const handle = `${name}-${tag}`.toLowerCase();
  await sql!`
    insert into players (id, email, display_name, handle, age_bracket, terms_accepted_at, joined_at, discord)
    values (${id}, ${handle + "@example.test"}, ${name}, ${handle}, '35-44', now(), now(), ${name + "#1"})
  `;
  return { id, handle };
}

async function friends(a: { id: string }, b: { id: string }) {
  expect(await sendFriendRequest(sql!, a.id, b.id, null)).toBe("sent");
  const inbox = await loadInbox(sql!, b.id);
  const req = inbox.incoming.find((r) => r.id === a.id)!;
  expect(await answerFriendRequest(sql!, req.requestId, b.id, true)).toBe(true);
}

describe.skipIf(!sql)("friends and messages", () => {
  afterAll(async () => {
    await sql!`delete from players where email like ${"%-" + tag + "@example.test"}`;
    await sql!.end();
  });

  it("sends a request with a note, once, and shows it to both sides", async () => {
    const a = await member("Asker");
    const b = await member("Asked");
    expect(await sendFriendRequest(sql!, a.id, b.id, "Fancy a dungeon?")).toBe(
      "sent",
    );
    expect(await sendFriendRequest(sql!, a.id, b.id, null)).toBe("already");
    expect(await sendFriendRequest(sql!, a.id, a.id, null)).toBe("unavailable");
    expect(await sendFriendRequest(sql!, a.id, "nope", null)).toBe(
      "unavailable",
    );

    const theirs = await loadInbox(sql!, b.id);
    expect(theirs.incoming).toHaveLength(1);
    expect(theirs.incoming[0].note).toBe("Fancy a dungeon?");
    expect(theirs.incoming[0].displayName).toBe("Asker");
    const mine = await loadInbox(sql!, a.id);
    expect(mine.outgoing.map((r) => r.id)).toEqual([b.id]);

    const view = await loadProfileAs(sql!, { handle: b.handle }, a.id);
    expect(view!.relation.sentRequestId).toBe(mine.outgoing[0].requestId);
    expect(view!.relation.isFriend).toBe(false);
    const back = await loadProfileAs(sql!, { handle: a.handle }, b.id);
    expect(back!.relation.receivedRequest?.note).toBe("Fancy a dungeon?");

    // The badge counts the waiting request.
    const account = await findAccount(sql!, b.id);
    expect(account!.inboxCount).toBe(1);
  });

  it("only the person asked can answer; declining is quiet; cancelling works", async () => {
    const a = await member("Polite");
    const b = await member("Picky");
    await sendFriendRequest(sql!, a.id, b.id, null);
    const [req] = (await loadInbox(sql!, b.id)).incoming;
    expect(await answerFriendRequest(sql!, req.requestId, a.id, true)).toBe(
      false,
    );
    expect(await answerFriendRequest(sql!, req.requestId, b.id, false)).toBe(
      true,
    );
    expect((await loadInbox(sql!, b.id)).incoming).toHaveLength(0);
    expect((await loadInbox(sql!, b.id)).friends).toHaveLength(0);

    expect(await sendFriendRequest(sql!, b.id, a.id, null)).toBe("sent");
    const [out] = (await loadInbox(sql!, b.id)).outgoing;
    await cancelFriendRequest(sql!, out.requestId, a.id); // not theirs to cancel
    expect((await loadInbox(sql!, b.id)).outgoing).toHaveLength(1);
    await cancelFriendRequest(sql!, out.requestId, b.id);
    expect((await loadInbox(sql!, b.id)).outgoing).toHaveLength(0);
  });

  it("asking someone who already asked you makes you friends", async () => {
    const a = await member("First");
    const b = await member("Second");
    await sendFriendRequest(sql!, a.id, b.id, null);
    expect(await sendFriendRequest(sql!, b.id, a.id, null)).toBe("accepted");
    expect(await sendFriendRequest(sql!, a.id, b.id, null)).toBe("friends");
    expect((await loadInbox(sql!, a.id)).friends.map((f) => f.id)).toEqual([
      b.id,
    ]);
  });

  it("messages go only between friends, count as unread, and are marked seen", async () => {
    const a = await member("Writer");
    const b = await member("Reader");
    const c = await member("Stranger");
    await friends(a, b);
    const [wow] = await sql!<
      { id: string }[]
    >`select id from games where slug = 'wow-forever'`;
    await sql!`insert into player_games (player_id, game_id, is_main) values (${b.id}, ${wow.id}, true)`;
    await sql!`insert into characters (player_id, game_id, first_name, surname, is_main) values
      (${b.id}, ${wow.id}, 'Lumen', 'Dawn', true), (${b.id}, ${wow.id}, 'Alt', null, false)`;
    const chat = (await loadConversation(sql!, a.id, b.handle, 50))!;
    expect(chat.messages).toEqual([]);
    expect(chat.friend.displayName).toBe("Reader");
    expect(chat.friend.mainCharacter).toBe("Lumen Dawn");
    expect(
      (await loadConversation(sql!, b.id, a.handle, 50))!.friend.mainCharacter,
    ).toBeNull();
    expect(await loadConversation(sql!, c.id, b.handle, 50)).toBeNull();

    expect(
      await sendMessage(sql!, a.id, chat.friendshipId, "  Hello there  "),
    ).toBe("sent");
    expect(await sendMessage(sql!, a.id, chat.friendshipId, "   ")).toBe(
      "empty",
    );
    expect(await sendMessage(sql!, c.id, chat.friendshipId, "Let me in")).toBe(
      "not_friends",
    );
    expect(await sendMessage(sql!, a.id, "nope", "x")).toBe("not_friends");
    await sendMessage(sql!, a.id, chat.friendshipId, "x".repeat(1500));

    const inbox = await loadInbox(sql!, b.id);
    expect(inbox.friends[0].unread).toBe(2);
    expect(inbox.friends[0].lastFromMe).toBe(false);
    expect((await findAccount(sql!, b.id))!.inboxCount).toBe(2);
    expect((await findAccount(sql!, a.id))!.inboxCount).toBe(0);

    const theirs = (await loadConversation(sql!, b.id, a.handle, 50))!;
    expect(theirs.messages.map((m) => m.mine)).toEqual([false, false]);
    expect(theirs.messages[0].body).toBe("Hello there");
    expect(theirs.messages[1].body).toHaveLength(1000);

    expect(
      (await loadConversation(sql!, a.id, b.handle, 50))!.friendReadAt,
    ).toBeNull();
    await markRead(sql!, chat.friendshipId, b.id);
    expect((await loadInbox(sql!, b.id)).friends[0].unread).toBe(0);
    const after = (await loadConversation(sql!, a.id, b.handle, 50))!;
    expect(after.friendReadAt).not.toBeNull();
    expect(
      new Date(after.friendReadAt!) >= new Date(after.messages[1].at),
    ).toBe(true);
  });

  it("shows the newest page first and says when there is more", async () => {
    const a = await member("Chatty");
    const b = await member("Patient");
    await friends(a, b);
    const { friendshipId } = (await loadConversation(
      sql!,
      a.id,
      b.handle,
      50,
    ))!;
    await sql!`
      insert into messages (friendship_id, sender_id, body, created_at)
      select ${friendshipId}, ${a.id}, 'm' || n, now() - interval '1 hour' + n * interval '1 second'
      from generate_series(1, 55) n`;
    const page = (await loadConversation(sql!, b.id, a.handle))!;
    expect(page.messages).toHaveLength(50);
    expect(page.messages[0].body).toBe("m6");
    expect(page.messages[49].body).toBe("m55");
    expect(page.hasEarlier).toBe(true);
    const all = (await loadConversation(sql!, b.id, a.handle, 100))!;
    expect(all.messages).toHaveLength(55);
    expect(all.hasEarlier).toBe(false);
  });

  it("slows down someone sending too fast", async () => {
    const a = await member("Flood");
    const b = await member("Target");
    await friends(a, b);
    const { friendshipId } = (await loadConversation(
      sql!,
      a.id,
      b.handle,
      50,
    ))!;
    for (let i = 0; i < MESSAGES_PER_MINUTE; i++) {
      expect(await sendMessage(sql!, a.id, friendshipId, `n${i}`)).toBe("sent");
    }
    expect(await sendMessage(sql!, a.id, friendshipId, "one more")).toBe(
      "too_fast",
    );
  });

  it("friends see friends-only fields; search never matches on them", async () => {
    const a = await member("Open");
    const b = await member("Looker");
    const before = await loadProfileAs(sql!, { handle: a.handle }, b.id);
    expect(before!.profile.friendsOnly).toContain("discord");
    expect(before!.relation.isFriend).toBe(false);
    await friends(a, b);
    expect(
      (await loadProfileAs(sql!, { handle: a.handle }, b.id))!.relation
        .isFriend,
    ).toBe(true);

    await sql!`update players set gender = 'woman', hidden = '{}', friends_only = '{gender}' where id = ${a.id}`;
    const f = parseFilters({ gender: "woman", q: `open-${tag}` }, defs);
    const found = await searchPlayers(sql!, b.id, f);
    expect(found.cards.map((p) => p.handle)).not.toContain(a.handle);
    const plain = await searchPlayers(
      sql!,
      b.id,
      parseFilters({ q: `open-${tag}` }, defs),
    );
    expect(plain.cards.map((p) => p.handle)).toContain(a.handle);
  });

  it("lets the two friends react to a message, and nobody else", async () => {
    const a = await member("Sender");
    const b = await member("Reactor");
    const c = await member("Outsider");
    await friends(a, b);
    const { friendshipId } = (await loadConversation(sql!, a.id, b.handle))!;
    await sendMessage(sql!, a.id, friendshipId, "gg");
    const [msg] = (await loadConversation(sql!, a.id, b.handle))!.messages;
    expect(msg.reactions).toEqual([]);

    expect(await toggleReaction(sql!, b.id, msg.id, "🔥")).toBe(true);
    expect(await toggleReaction(sql!, a.id, msg.id, "🔥")).toBe(true);
    expect(await toggleReaction(sql!, b.id, msg.id, "❤️")).toBe(true);
    expect(await toggleReaction(sql!, c.id, msg.id, "🔥")).toBe(false);
    expect(await toggleReaction(sql!, b.id, msg.id, "💩")).toBe(false);
    expect(await toggleReaction(sql!, b.id, "nope", "🔥")).toBe(false);

    const [mine] = (await loadConversation(sql!, a.id, b.handle))!.messages;
    expect(mine.reactions).toEqual([
      { emoji: "🔥", count: 2, mine: true },
      { emoji: "❤️", count: 1, mine: false },
    ]);
    // Tapping your own reaction takes it off.
    await toggleReaction(sql!, a.id, msg.id, "🔥");
    const [after] = (await loadConversation(sql!, a.id, b.handle))!.messages;
    expect(after.reactions[0]).toEqual({ emoji: "🔥", count: 1, mine: false });
  });

  it("unfriending removes the chat for both", async () => {
    const a = await member("Leaver");
    const b = await member("Left");
    await friends(a, b);
    const { friendshipId } = (await loadConversation(
      sql!,
      a.id,
      b.handle,
      50,
    ))!;
    await sendMessage(sql!, a.id, friendshipId, "bye");
    await unfriend(sql!, a.id, b.id);
    expect(await loadConversation(sql!, b.id, a.handle, 50)).toBeNull();
    const [{ n }] = await sql!<{ n: number }[]>`
      select count(*)::int as n from messages where friendship_id = ${friendshipId}`;
    expect(n).toBe(0);
  });

  it("blocking ends everything and hides each from the other", async () => {
    const a = await member("Blocker");
    const b = await member("Blocked");
    await friends(a, b);
    await blockPlayer(sql!, a.id, b.id);
    expect((await loadInbox(sql!, a.id)).friends).toHaveLength(0);
    expect((await loadInbox(sql!, a.id)).blocked.map((p) => p.id)).toEqual([
      b.id,
    ]);
    expect((await loadInbox(sql!, b.id)).blocked).toHaveLength(0);
    expect(await sendFriendRequest(sql!, b.id, a.id, null)).toBe("unavailable");
    expect(
      (await loadProfileAs(sql!, { handle: a.handle }, b.id))!.relation
        .blockedMe,
    ).toBe(true);
    expect(
      (await loadProfileAs(sql!, { handle: b.handle }, a.id))!.relation
        .blockedByMe,
    ).toBe(true);

    const f = parseFilters({ q: `blocker-${tag}` }, defs);
    expect((await searchPlayers(sql!, b.id, f)).cards).toHaveLength(0);
    const g = parseFilters({ q: `blocked-${tag}` }, defs);
    expect((await searchPlayers(sql!, a.id, g)).cards).toHaveLength(0);

    await unblockPlayer(sql!, a.id, b.id);
    expect(await sendFriendRequest(sql!, b.id, a.id, null)).toBe("sent");
  });

  it("files a report with the message attached, and lets an admin resolve it", async () => {
    const a = await member("Rude");
    const b = await member("Reporter");
    await friends(a, b);
    const { friendshipId } = (await loadConversation(
      sql!,
      a.id,
      b.handle,
      50,
    ))!;
    await sendMessage(sql!, a.id, friendshipId, "something unkind");
    const [msg] = (await loadConversation(sql!, b.id, a.handle, 50))!.messages;
    expect(
      await reportPlayer(
        sql!,
        b.id,
        a.id,
        "harassment",
        "Out of nowhere",
        msg.id,
      ),
    ).toBe(true);
    expect(
      await reportPlayer(sql!, b.id, a.id, "made-up-reason", null, null),
    ).toBe(false);
    expect(await reportPlayer(sql!, b.id, b.id, "spam", null, null)).toBe(
      false,
    );

    const report = (await loadReports(sql!)).find(
      (r) => r.reportedHandle === a.handle,
    )!;
    expect(report.messageText).toBe("something unkind");
    expect(report.reporter).toBe("Reporter");
    expect(report.status).toBe("open");
    // The reported text is kept even if the chat is later removed.
    await unfriend(sql!, a.id, b.id);
    expect(
      (await loadReports(sql!)).find((r) => r.id === report.id)!.messageText,
    ).toBe("something unkind");
    await resolveReport(sql!, report.id);
    expect(
      (await loadReports(sql!)).find((r) => r.id === report.id)!.status,
    ).toBe("resolved");
  });
});
