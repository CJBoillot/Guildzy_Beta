import { Suspense } from "react";
import Link from "next/link";
import { characterLine, characterName } from "@/components/profile-view";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { loadDiscover, loadGames } from "@/lib/profile/data";
import { timed } from "@/lib/query-stats";

export const metadata = { title: "Discover · Guildzy" };

export default function DiscoverPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Discover</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Players />
      </Suspense>
    </>
  );
}

async function Players() {
  const viewer = await requireMember();
  const sql = getSql();
  const [cards, games] = sql
    ? await Promise.all([
        timed(() => loadDiscover(sql, viewer.id)),
        timed(() => loadGames(sql)),
      ])
    : [[], []];

  if (cards.length === 0) {
    return (
      <section className="glass mt-6 p-6 md:p-8">
        <h2 className="text-xl font-semibold">Nobody else here yet</h2>
        <p className="mt-2 text-muted">
          You&apos;re one of the first. Players appear here as they join, with
          the fullest profiles first.
        </p>
        <Link href="/profile" className="btn-primary mt-5">
          Work on my profile
        </Link>
      </section>
    );
  }

  return (
    <>
      <p className="mt-2 text-muted">
        Players, fullest profiles first. Matching comes next.
      </p>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2">
        {cards.map((card) => {
          const game = games.find((g) => g.id === card.character?.gameId);
          return (
            <li key={card.handle} className="min-w-0">
              <Link
                href={`/u/${card.handle}`}
                className="glass flex min-h-24 items-center gap-4 p-5 transition-transform hover:-translate-y-0.5"
              >
                <span
                  aria-hidden="true"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-900 font-[family-name:var(--font-display)] text-2xl font-bold uppercase shadow-[0_0_0_2px_#3b82f6,0_0_20px_-2px_rgba(59,130,246,0.8)]"
                >
                  {card.displayName.charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold break-words">
                    {card.displayName}
                  </span>
                  <span className="block text-sm break-words text-muted">
                    {card.character
                      ? `${characterName(card.character)} · ${characterLine(game, card.character.details)}`
                      : "No main character yet"}
                  </span>
                </span>
                <span className="shrink-0 text-sm text-muted">
                  {card.completeness}%
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
