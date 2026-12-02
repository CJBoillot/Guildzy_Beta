import { Fragment, Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { PersonMenu, ReportMessage } from "@/components/person-menu";
import { MessageRow } from "@/components/message-row";
import { LiveChat } from "@/components/live-chat";
import { DayDivider, LocalTime } from "@/components/local-time";
import { inputClass } from "@/components/form";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { env } from "@/lib/env";
import {
  MESSAGE_MAX,
  PAGE_OF_MESSAGES,
  loadConversation,
  markRead,
} from "@/lib/social/data";
import { timed } from "@/lib/query-stats";
import { send } from "../../social/actions";

export const metadata = { title: "Chat · Guildzy" };

const NOTES: Record<string, string> = {
  not_friends: "You can only message friends.",
  too_fast: "You're sending messages very quickly. Give it a moment.",
  reported: "Thanks. Your report has been sent for review.",
  report_failed: "That report couldn't be sent.",
};

export default function ChatPage({
  params,
  searchParams,
}: PageProps<"/inbox/[handle]">) {
  return (
    <Suspense fallback={<h1 className="text-3xl font-bold">Chat</h1>}>
      <Chat params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Chat({ params, searchParams }: PageProps<"/inbox/[handle]">) {
  const viewer = await requireMember();
  const [{ handle }, query] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9-]{3,40}$/.test(handle)) notFound();
  const sql = getSql();
  if (!sql) notFound();
  const shown =
    Number(typeof query.n === "string" ? query.n : "") || PAGE_OF_MESSAGES;
  const chat = await timed(() =>
    loadConversation(sql, viewer.id, handle, shown),
  );
  if (!chat) notFound();
  // Opening the chat is what marks it read.
  await timed(() => markRead(sql, chat.friendshipId, viewer.id));

  const note = typeof query.note === "string" ? NOTES[query.note] : undefined;
  const { friend, messages } = chat;
  const mine = messages.filter((m) => m.mine);
  const theirs = messages.filter((m) => !m.mine);
  const lastMine = mine[mine.length - 1];
  // "Seen" sits under your message only while it is the newest in the chat.
  const seen =
    !!lastMine &&
    messages[messages.length - 1] === lastMine &&
    !!chat.friendReadAt &&
    new Date(chat.friendReadAt) >= new Date(lastMine.at);
  const here = `/inbox/${friend.handle}`;

  return (
    <div className="flex min-h-[calc(100dvh-13rem)] flex-col md:min-h-[calc(100dvh-9rem)]">
      <header className="flex flex-wrap items-center gap-3">
        <Link
          href="/inbox"
          aria-label="Back to inbox"
          className="btn-secondary min-w-11 px-3"
        >
          <span aria-hidden="true">←</span>
        </Link>
        <Avatar
          id={friend.id}
          name={friend.displayName}
          avatar={friend.avatar}
          online={friend.online}
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold break-words">
            <Link
              href={`/u/${friend.handle}`}
              className="underline-offset-4 hover:underline"
            >
              {friend.displayName}
            </Link>
          </h1>
          {friend.mainCharacter ? (
            <p className="text-sm break-words text-slate-300">
              {friend.mainCharacter}
            </p>
          ) : null}
          <p className="flex items-center gap-2 text-xs text-muted">
            {friend.online ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-full bg-green-400"
                />
                Online
              </>
            ) : friend.lastSeen ? (
              <>
                Last seen <LocalTime iso={friend.lastSeen} style="ago" />
              </>
            ) : (
              "Offline"
            )}
          </p>
        </div>
        <PersonMenu
          id={friend.id}
          name={friend.displayName}
          isFriend
          back={here}
        />
      </header>

      {note ? (
        <p role="status" className="glass mt-3 p-3 text-sm">
          {note}
        </p>
      ) : null}

      <section
        aria-label="Messages"
        className="mt-4 flex flex-1 flex-col gap-2"
      >
        {chat.hasEarlier ? (
          <p className="text-center">
            <Link
              href={`${here}?n=${messages.length + PAGE_OF_MESSAGES}`}
              className="btn-secondary text-sm"
            >
              Show earlier messages
            </Link>
          </p>
        ) : null}
        {messages.length === 0 ? (
          <p className="glass p-5 text-muted">
            You&apos;re friends now. Say hello and sort out when to play.
          </p>
        ) : null}
        {messages.map((m, i) => (
          <Fragment key={m.id}>
            <DayDivider iso={m.at} previous={messages[i - 1]?.at ?? null} />
            <MessageRow
              messageId={m.id}
              mine={m.mine}
              reactions={m.reactions}
              after={
                !m.mine ? (
                  <ReportMessage
                    id={friend.id}
                    name={friend.displayName}
                    back={here}
                    messageId={m.id}
                  />
                ) : null
              }
            >
              <div
                className={`max-w-[78%] min-w-0 rounded-2xl px-4 py-2.5 ${
                  m.mine
                    ? "rounded-br-md bg-blue-600/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    : "glass rounded-bl-md"
                }`}
              >
                <p className="break-words whitespace-pre-line">{m.body}</p>
                <p className="mt-1 text-right text-xs text-muted">
                  <LocalTime iso={m.at} style="clock" />
                </p>
              </div>
            </MessageRow>
          </Fragment>
        ))}
        {seen ? <p className="text-right text-xs text-muted">Seen</p> : null}
        <div id="chat-end" />
      </section>

      <div className="sticky bottom-24 z-10 mt-3 md:bottom-4">
        <LiveChat
          topic={chat.friendshipId}
          url={env.NEXT_PUBLIC_SUPABASE_URL ?? null}
          apiKey={env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? null}
          friendName={friend.displayName}
          refreshOnOpen={viewer.inboxCount > 0}
          lastMineId={lastMine?.id ?? null}
          lastTheirsId={theirs[theirs.length - 1]?.id ?? null}
        />
        <form
          action={send}
          className="glass flex items-end gap-2 p-2"
          key={lastMine?.id ?? "first"}
        >
          <input type="hidden" name="friendship_id" value={chat.friendshipId} />
          <input type="hidden" name="handle" value={friend.handle} />
          <textarea
            name="body"
            required
            rows={1}
            maxLength={MESSAGE_MAX}
            placeholder="Message"
            aria-label="Message"
            className={`${inputClass} max-h-40 min-h-11 flex-1 resize-none`}
          />
          <button type="submit" className="btn-primary shrink-0 px-5">
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
