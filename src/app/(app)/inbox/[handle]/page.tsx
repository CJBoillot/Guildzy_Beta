import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { LiveChat } from "@/components/live-chat";
import { LocalTime } from "@/components/local-time";
import { inputClass } from "@/components/form";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { env } from "@/lib/env";
import {
  MESSAGE_MAX,
  PAGE_OF_MESSAGES,
  REPORT_REASONS,
  loadConversation,
  markRead,
} from "@/lib/social/data";
import { timed } from "@/lib/query-stats";
import { block, report, send } from "../../social/actions";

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
          <p className="flex items-center gap-2 text-sm text-muted">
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
        <details className="group relative">
          <summary className="btn-secondary min-w-11 cursor-pointer list-none px-3 [&::-webkit-details-marker]:hidden">
            <span className="sr-only">More options</span>
            <span aria-hidden="true">⋯</span>
          </summary>
          <div className="glass absolute right-0 z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] p-4">
            <form action={report}>
              <input type="hidden" name="other_id" value={friend.id} />
              <input type="hidden" name="back" value={here} />
              <label className="block text-sm">
                Report {friend.displayName}
                <select name="reason" required className={`${inputClass} mt-2`}>
                  {REPORT_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>
              <input
                type="text"
                name="details"
                maxLength={500}
                placeholder="Anything we should know (optional)"
                aria-label="Details"
                className={`${inputClass} mt-2`}
              />
              <button
                type="submit"
                className="btn-secondary mt-3 w-full text-sm"
              >
                Send report
              </button>
            </form>
            <form
              action={block}
              className="mt-3 border-t border-slate-400/10 pt-3"
            >
              <input type="hidden" name="other_id" value={friend.id} />
              <button
                type="submit"
                className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-orange-400/40 px-4 text-sm"
              >
                Block {friend.displayName}
              </button>
              <p className="mt-2 text-xs text-muted">
                Blocking ends the friendship, removes this chat, and hides you
                from each other.
              </p>
            </form>
          </div>
        </details>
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
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-end gap-1 ${m.mine ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[82%] min-w-0 rounded-2xl px-4 py-2.5 ${
                m.mine
                  ? "rounded-br-md bg-blue-600/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                  : "glass rounded-bl-md"
              }`}
            >
              <p className="break-words whitespace-pre-line">{m.body}</p>
              <p className="mt-1 text-right text-xs text-muted">
                <LocalTime iso={m.at} />
              </p>
            </div>
            {!m.mine ? (
              <form action={report}>
                <input type="hidden" name="other_id" value={friend.id} />
                <input type="hidden" name="message_id" value={m.id} />
                <input type="hidden" name="reason" value="inappropriate" />
                <input type="hidden" name="back" value={here} />
                <button
                  type="submit"
                  aria-label="Report this message"
                  title="Report this message"
                  className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted hover:text-ink"
                >
                  <span aria-hidden="true">⚑</span>
                </button>
              </form>
            ) : null}
          </div>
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
