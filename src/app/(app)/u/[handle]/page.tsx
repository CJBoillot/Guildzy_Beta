import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { inputClass } from "@/components/form";
import { ProfileView } from "@/components/profile-view";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { loadGames, loadProfileAs } from "@/lib/profile/data";
import { visibleTo } from "@/lib/profile/privacy";
import type { Profile, Relation } from "@/lib/profile/types";
import { REPORT_REASONS, REQUEST_NOTE_MAX } from "@/lib/social/data";
import { timed } from "@/lib/query-stats";
import {
  answerRequest,
  block,
  cancelRequest,
  removeFriend,
  report,
  requestFriend,
  unblock,
} from "../../social/actions";

export const metadata = { title: "Player · Guildzy" };

const NOTES: Record<string, string> = {
  sent: "Friend request sent.",
  accepted: "You're now friends.",
  declined: "Request declined. They aren't told.",
  cancelled: "Request cancelled.",
  already: "You've already asked. They haven't answered yet.",
  friends: "You're already friends.",
  unavailable: "That isn't possible right now.",
  limit: "You've sent a lot of requests today. Try again tomorrow.",
  unfriended: "Friend removed.",
  unblocked: "Player unblocked.",
  reported: "Thanks. Your report has been sent for review.",
  report_failed: "That report couldn't be sent.",
  gone: "That request is no longer there.",
};

export default function PlayerPage({
  params,
  searchParams,
}: PageProps<"/u/[handle]">) {
  return (
    <Suspense fallback={<h1 className="text-3xl font-bold">Player</h1>}>
      <Player params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Player({ params, searchParams }: PageProps<"/u/[handle]">) {
  const viewer = await requireMember();
  const [{ handle }, query] = await Promise.all([params, searchParams]);
  if (!/^[a-z0-9-]{3,40}$/.test(handle)) notFound();
  if (handle === viewer.handle) redirect("/profile");
  const sql = getSql();
  if (!sql) notFound();
  const [found, games] = await Promise.all([
    timed(() => loadProfileAs(sql, { handle }, viewer.id)),
    timed(() => loadGames(sql)),
  ]);
  // Someone who has blocked you simply isn't there.
  if (!found || found.relation.blockedMe) notFound();
  const { profile, relation } = found;
  const note = typeof query.note === "string" ? NOTES[query.note] : undefined;
  const notice = note ? (
    <p role="status" className="glass mb-4 p-4">
      {note}
    </p>
  ) : null;

  if (relation.blockedByMe) {
    return (
      <>
        {notice}
        <section className="glass p-6">
          <h1 className="text-2xl font-bold break-words">
            {profile.displayName}
          </h1>
          <p className="mt-2 text-muted">
            You&apos;ve blocked this player, so you don&apos;t see each other on
            Guildzy.
          </p>
          <form action={unblock} className="mt-5">
            <input type="hidden" name="other_id" value={profile.id} />
            <input type="hidden" name="back" value={`/u/${profile.handle}`} />
            <button type="submit" className="btn-secondary">
              Unblock
            </button>
          </form>
        </section>
      </>
    );
  }

  // Hidden and friends-only fields are removed here, before anything is drawn.
  const seen = visibleTo(viewer.id, profile, relation.isFriend);
  return (
    <>
      {notice}
      <ProfileView
        profile={seen}
        games={games}
        isOwner={false}
        actions={<Actions profile={profile} relation={relation} />}
      />
    </>
  );
}

function Actions({
  profile,
  relation,
}: {
  profile: Profile;
  relation: Relation;
}) {
  const here = `/u/${profile.handle}`;
  return (
    <div className="border-t border-slate-400/10 pt-5">
      {relation.isFriend ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip border-green-400/50 text-green-300">
            Friends
          </span>
          <Link href={`/inbox/${profile.handle}`} className="btn-primary">
            Message
          </Link>
        </div>
      ) : relation.receivedRequest ? (
        <div>
          <p className="font-semibold">
            {profile.displayName} wants to be friends.
          </p>
          {relation.receivedRequest.note ? (
            <p className="mt-2 break-words whitespace-pre-line text-muted">
              {relation.receivedRequest.note}
            </p>
          ) : null}
          <form action={answerRequest} className="mt-3 flex flex-wrap gap-2">
            <input
              type="hidden"
              name="request_id"
              value={relation.receivedRequest.id}
            />
            <input type="hidden" name="back" value={here} />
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
        </div>
      ) : relation.sentRequestId ? (
        <form
          action={cancelRequest}
          className="flex flex-wrap items-center gap-3"
        >
          <input
            type="hidden"
            name="request_id"
            value={relation.sentRequestId}
          />
          <input type="hidden" name="back" value={here} />
          <span className="chip">Friend request sent</span>
          <button type="submit" className="btn-secondary text-sm">
            Cancel request
          </button>
        </form>
      ) : (
        <details className="group">
          <summary className="flex cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="btn-primary">Add friend</span>
          </summary>
          <form action={requestFriend} className="mt-4">
            <input type="hidden" name="to_id" value={profile.id} />
            <input type="hidden" name="back" value={here} />
            <label className="block">
              <span className="font-medium">Add a note (optional)</span>
              <span className="mt-1 block text-sm text-muted">
                Say why you&apos;d like to play together. They see this with
                your request.
              </span>
              <textarea
                name="note"
                rows={3}
                maxLength={REQUEST_NOTE_MAX}
                className={`${inputClass} mt-2`}
                aria-label="Note"
              />
            </label>
            <button type="submit" className="btn-primary mt-3">
              Send friend request
            </button>
          </form>
        </details>
      )}

      <details className="group mt-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm text-muted underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
          Report or block
        </summary>
        <div className="mt-2 flex flex-col gap-4">
          <form action={report}>
            <input type="hidden" name="other_id" value={profile.id} />
            <input type="hidden" name="back" value={here} />
            <label className="block text-sm">
              Why are you reporting {profile.displayName}?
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
            <button type="submit" className="btn-secondary mt-3 text-sm">
              Send report
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            {relation.isFriend ? (
              <form action={removeFriend}>
                <input type="hidden" name="other_id" value={profile.id} />
                <input type="hidden" name="back" value={here} />
                <button type="submit" className="btn-secondary text-sm">
                  Unfriend
                </button>
              </form>
            ) : null}
            <form action={block}>
              <input type="hidden" name="other_id" value={profile.id} />
              <button
                type="submit"
                className="inline-flex min-h-11 items-center rounded-full border border-orange-400/40 px-4 text-sm"
              >
                Block {profile.displayName}
              </button>
            </form>
          </div>
        </div>
      </details>
    </div>
  );
}
