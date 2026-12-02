import { Suspense } from "react";
import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { loadInbox, type Inbox, type Person } from "@/lib/social/data";
import { timed } from "@/lib/query-stats";
import {
  answerRequest,
  cancelRequest,
  removeFriend,
  unblock,
} from "../social/actions";

export const metadata = { title: "Inbox · Guildzy" };

const NOTES: Record<string, string> = {
  sent: "Friend request sent.",
  accepted: "You're now friends.",
  declined: "Request declined. They aren't told.",
  cancelled: "Request cancelled.",
  already: "You've already asked. They haven't answered yet.",
  friends: "You're already friends.",
  unavailable: "That isn't possible right now.",
  limit: "You've sent a lot of requests today. Try again tomorrow.",
  gone: "That request is no longer there.",
  unfriended: "Friend removed.",
  blocked: "Player blocked. You won't see each other on Guildzy.",
  unblocked: "Player unblocked.",
  reported: "Thanks. Your report has been sent for review.",
  report_failed: "That report couldn't be sent.",
};

const TABS = [
  { id: "messages", label: "Messages" },
  { id: "requests", label: "Requests" },
  { id: "friends", label: "Friends" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function InboxPage({ searchParams }: PageProps<"/inbox">) {
  return (
    <>
      <h1 className="text-3xl font-bold">Inbox</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function Avatar({ name, online }: { name: string; online?: boolean }) {
  return (
    <span className="relative shrink-0">
      <span
        aria-hidden="true"
        className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 font-[family-name:var(--font-display)] text-xl font-bold uppercase shadow-[0_0_0_2px_#3b82f6,0_0_16px_-2px_rgba(59,130,246,0.7)]"
      >
        {name.charAt(0)}
      </span>
      {online ? (
        <span
          role="img"
          aria-label="Online"
          className="absolute right-0 bottom-0 h-3.5 w-3.5 rounded-full border-2 border-slate-900 bg-green-400"
        />
      ) : null}
    </span>
  );
}

async function Content({
  searchParams,
}: Pick<PageProps<"/inbox">, "searchParams">) {
  const viewer = await requireMember();
  const sql = getSql();
  const [inbox, params] = await Promise.all([
    sql
      ? timed(() => loadInbox(sql, viewer.id))
      : Promise.resolve<Inbox>({
          incoming: [],
          outgoing: [],
          friends: [],
          blocked: [],
        }),
    searchParams,
  ]);
  const wanted = typeof params.tab === "string" ? params.tab : "";
  const tab: Tab = TABS.some((t) => t.id === wanted)
    ? (wanted as Tab)
    : "messages";
  const note = typeof params.note === "string" ? NOTES[params.note] : undefined;
  const unread = inbox.friends.reduce((n, f) => n + f.unread, 0);
  const counts: Record<Tab, number> = {
    messages: unread,
    requests: inbox.incoming.length,
    friends: inbox.friends.length,
  };

  return (
    <>
      {note ? (
        <p role="status" className="glass mt-4 p-4">
          {note}
        </p>
      ) : null}
      <nav aria-label="Inbox sections" className="mt-4">
        <ul className="glass flex p-1">
          {TABS.map((t) => (
            <li key={t.id} className="min-w-0 flex-1">
              <Link
                href={`/inbox?tab=${t.id}`}
                aria-current={tab === t.id ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-2xl px-2 text-sm font-medium ${
                  tab === t.id
                    ? "border border-blue-400/60 bg-blue-500/25 text-ink"
                    : "border border-transparent text-muted"
                }`}
              >
                <span className="truncate">{t.label}</span>
                {counts[t.id] > 0 ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      t.id === "friends"
                        ? "bg-slate-500/40"
                        : "bg-accent text-white"
                    }`}
                  >
                    {counts[t.id]}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "messages" ? <Messages inbox={inbox} /> : null}
      {tab === "requests" ? <Requests inbox={inbox} /> : null}
      {tab === "friends" ? <Friends inbox={inbox} /> : null}
    </>
  );
}

function Empty({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="glass mt-5 p-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-muted">{children}</p>
      <Link href="/discover" className="btn-primary mt-5">
        Find players
      </Link>
    </section>
  );
}

function Messages({ inbox }: { inbox: Inbox }) {
  if (inbox.friends.length === 0) {
    return (
      <Empty title="No conversations yet">
        You can message a player once you&apos;re friends. Send a friend request
        from their profile.
      </Empty>
    );
  }
  return (
    <ul className="mt-5 flex flex-col gap-3">
      {inbox.friends.map((f) => (
        <li key={f.id}>
          <Link
            href={`/inbox/${f.handle}`}
            className="glass flex min-h-20 items-center gap-4 p-4"
          >
            <Avatar name={f.displayName} online={f.online} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold break-words">
                {f.displayName}
              </span>
              <span
                className={`block truncate text-sm ${f.unread ? "text-ink" : "text-muted"}`}
              >
                {f.lastMessage
                  ? `${f.lastFromMe ? "You: " : ""}${f.lastMessage}`
                  : "Say hello"}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted">
              {f.lastAt ? <LocalTime iso={f.lastAt} style="ago" /> : null}
              {f.unread > 0 ? (
                <span
                  aria-label={`${f.unread} unread`}
                  className="rounded-full bg-accent px-2 py-0.5 font-semibold text-white"
                >
                  {f.unread}
                </span>
              ) : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Requests({ inbox }: { inbox: Inbox }) {
  if (inbox.incoming.length + inbox.outgoing.length === 0) {
    return (
      <Empty title="No requests waiting">
        Friend requests you receive or send appear here until they&apos;re
        answered.
      </Empty>
    );
  }
  return (
    <>
      {inbox.incoming.length ? (
        <section className="mt-5">
          <h2 className="text-lg font-semibold">Waiting for your answer</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {inbox.incoming.map((r) => (
              <li key={r.requestId} className="glass p-4">
                <div className="flex items-center gap-4">
                  <Avatar name={r.displayName} />
                  <span className="min-w-0 flex-1">
                    <Link
                      href={`/u/${r.handle}`}
                      className="block font-semibold break-words underline-offset-4 hover:underline"
                    >
                      {r.displayName}
                    </Link>
                    <span className="block text-xs text-muted">
                      <LocalTime iso={r.at} style="ago" />
                    </span>
                  </span>
                </div>
                {r.note ? (
                  <p className="mt-3 break-words whitespace-pre-line">
                    {r.note}
                  </p>
                ) : null}
                <form
                  action={answerRequest}
                  className="mt-4 flex flex-wrap gap-2"
                >
                  <input type="hidden" name="request_id" value={r.requestId} />
                  <input
                    type="hidden"
                    name="back"
                    value="/inbox?tab=requests"
                  />
                  <button
                    type="submit"
                    name="answer"
                    value="accept"
                    className="btn-primary"
                  >
                    Accept
                  </button>
                  <button
                    type="submit"
                    name="answer"
                    value="decline"
                    className="btn-secondary"
                  >
                    Decline
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {inbox.outgoing.length ? (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">Sent by you</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {inbox.outgoing.map((r) => (
              <li
                key={r.requestId}
                className="glass flex flex-wrap items-center gap-4 p-4"
              >
                <Avatar name={r.displayName} />
                <span className="min-w-0 flex-1 basis-40">
                  <Link
                    href={`/u/${r.handle}`}
                    className="block font-semibold break-words underline-offset-4 hover:underline"
                  >
                    {r.displayName}
                  </Link>
                  <span className="block text-xs text-muted">
                    Sent <LocalTime iso={r.at} style="ago" />
                  </span>
                </span>
                <form action={cancelRequest}>
                  <input type="hidden" name="request_id" value={r.requestId} />
                  <input
                    type="hidden"
                    name="back"
                    value="/inbox?tab=requests"
                  />
                  <button type="submit" className="btn-secondary text-sm">
                    Cancel
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function PersonRow({
  person,
  children,
  online,
}: {
  person: Person;
  children: React.ReactNode;
  online?: boolean;
}) {
  return (
    <li className="glass flex flex-wrap items-center gap-4 p-4">
      <Avatar name={person.displayName} online={online} />
      <Link
        href={`/u/${person.handle}`}
        className="min-w-0 flex-1 basis-40 font-semibold break-words underline-offset-4 hover:underline"
      >
        {person.displayName}
      </Link>
      <span className="flex flex-wrap gap-2">{children}</span>
    </li>
  );
}

function Friends({ inbox }: { inbox: Inbox }) {
  return (
    <>
      {inbox.friends.length === 0 ? (
        <Empty title="No friends yet">
          Find a player in Discover and send a friend request from their
          profile.
        </Empty>
      ) : (
        <ul className="mt-5 flex flex-col gap-3">
          {inbox.friends.map((f) => (
            <PersonRow key={f.id} person={f} online={f.online}>
              <Link
                href={`/inbox/${f.handle}`}
                className="btn-secondary text-sm"
              >
                Message
              </Link>
              <form action={removeFriend}>
                <input type="hidden" name="other_id" value={f.id} />
                <button
                  type="submit"
                  aria-label={`Remove ${f.displayName} as a friend`}
                  className="inline-flex min-h-11 items-center rounded-full border border-slate-400/25 px-4 text-sm text-muted hover:text-ink"
                >
                  Unfriend
                </button>
              </form>
            </PersonRow>
          ))}
        </ul>
      )}
      {inbox.blocked.length ? (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Blocked</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {inbox.blocked.map((b) => (
              <li
                key={b.id}
                className="glass flex flex-wrap items-center gap-4 p-4"
              >
                <span className="min-w-0 flex-1 basis-40 font-semibold break-words">
                  {b.displayName}
                </span>
                <form action={unblock}>
                  <input type="hidden" name="other_id" value={b.id} />
                  <button type="submit" className="btn-secondary text-sm">
                    Unblock
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
