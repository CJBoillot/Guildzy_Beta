import { Suspense } from "react";
import Link from "next/link";
import { FilterShell } from "@/components/filter-shell";
import { Chips, inputClass } from "@/components/form";
import { characterLine, characterName } from "@/components/profile-view";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import {
  PAGE_SIZE,
  SORTS,
  activeChips,
  filterDefs,
  parseFilters,
  privacyNotes,
  toQuery,
  type FilterDef,
  type Filters,
} from "@/lib/discover/filters";
import { searchPlayers, type ResultCard } from "@/lib/discover/search";
import { loadGames } from "@/lib/profile/data";
import { EXPERIENCE, LOOKING_FOR, labelOf } from "@/lib/profile/lists";
import type { GameDef } from "@/lib/profile/types";
import { timed } from "@/lib/query-stats";

export const metadata = { title: "Discover · Guildzy" };

export default function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  return (
    <>
      <h1 className="text-3xl font-bold">Discover</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const GROUPS = ["Character", "Game", "How they play", "About them"] as const;

async function Results({
  searchParams,
}: Pick<PageProps<"/discover">, "searchParams">) {
  const viewer = await requireMember();
  const sql = getSql();
  const [games, params] = await Promise.all([
    sql ? timed(() => loadGames(sql)) : Promise.resolve([] as GameDef[]),
    searchParams,
  ]);
  const game = games[0];
  const defs = filterDefs(game);
  const filters = parseFilters(params, defs);
  const result = sql
    ? await timed(() => searchPlayers(sql, viewer.id, filters))
    : { total: 0, cards: [], countries: [] };
  const chips = activeChips(filters, defs);
  const notes = privacyNotes(filters, defs);
  const more = result.total - result.cards.length;

  return (
    <div className="mt-4 grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <FilterShell activeCount={chips.length} startOpen={false}>
        <FilterForm
          filters={filters}
          defs={defs}
          countries={result.countries}
        />
      </FilterShell>

      <div className="min-w-0">
        <p className="text-muted" role="status">
          {chips.length
            ? result.total === 1
              ? "1 player matches your filters"
              : `${result.total} players match your filters`
            : result.total === 1
              ? "1 player"
              : `${result.total} players, fullest profiles first`}
        </p>

        {chips.length ? (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Filters in use">
            {chips.map((chip) => (
              <li key={chip.href + chip.label}>
                <Link
                  href={chip.href}
                  aria-label={`Remove filter ${chip.label}`}
                  className="chip min-h-11 gap-2 border-blue-400/60 bg-blue-500/20 px-3"
                >
                  {chip.label}
                  <span aria-hidden="true" className="text-lg leading-none">
                    ×
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <Link href="/discover" className="chip min-h-11 px-3 text-muted">
                Clear all
              </Link>
            </li>
          </ul>
        ) : null}

        {notes.length ? (
          <p className="mt-3 text-sm text-muted">
            Players who keep their {listWords(notes)} private are not included
            in this search.
          </p>
        ) : null}

        {result.cards.length === 0 ? (
          <section className="glass mt-5 p-6">
            <h2 className="text-xl font-semibold">No players match</h2>
            <p className="mt-2 text-muted">
              {chips.length
                ? "Try removing a filter above, or clear them all."
                : "You're one of the first. Players appear here as they join."}
            </p>
          </section>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {result.cards.map((card) => (
              <li key={card.handle} className="min-w-0">
                <Card
                  card={card}
                  game={games.find((g) => g.id === card.gameId)}
                />
              </li>
            ))}
          </ul>
        )}

        {more > 0 ? (
          <p className="mt-6 text-center">
            <Link
              href={`/discover${toQuery(filters, { shown: filters.shown + PAGE_SIZE })}`}
              className="btn-secondary"
              scroll={false}
            >
              Show more ({more} left)
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}

function listWords(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} or ${words[words.length - 1]}`;
}

function Card({ card, game }: { card: ResultCard; game: GameDef | undefined }) {
  const region = game?.fields
    .find((f) => f.key === "region")
    ?.options.find((o) => o.value === card.region)?.label;
  const tags = [
    labelOf(EXPERIENCE, card.experience),
    ...card.lookingFor.map((v) => labelOf(LOOKING_FOR, v)),
    region,
    [card.state, card.country].filter(Boolean).join(", ") || null,
  ].filter((t): t is string => !!t);
  return (
    <Link
      href={`/u/${card.handle}`}
      className="glass flex h-full flex-col gap-3 p-5 transition-transform hover:-translate-y-0.5"
    >
      <span className="flex items-center gap-4">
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
              ? `${card.character.isMain ? "" : "Alt: "}${characterName(card.character)} · ${characterLine(game, card.character.details)}`
              : "No main character yet"}
          </span>
        </span>
        <span className="shrink-0 text-sm text-muted">
          {card.completeness}%
        </span>
      </span>
      {tags.length ? (
        <span className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <span
              key={t}
              className="rounded-full border border-slate-400/25 px-2.5 py-0.5 text-xs text-muted"
            >
              {t}
            </span>
          ))}
        </span>
      ) : null}
    </Link>
  );
}

function Tick({
  name,
  label,
  checked,
}: {
  name: string;
  label: string;
  checked: boolean;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        name={name}
        value="1"
        defaultChecked={checked}
        className="h-5 w-5 shrink-0 accent-blue-500"
      />
      <span>{label}</span>
    </label>
  );
}

function FilterForm({
  filters,
  defs,
  countries,
}: {
  filters: Filters;
  defs: FilterDef[];
  countries: string[];
}) {
  const used = (def: FilterDef) => filters.picks[def.param]?.length ?? 0;
  return (
    // The address holds the filters, so a search can be bookmarked or shared.
    <form
      action="/discover"
      method="get"
      className="glass p-4"
      key={toQuery(filters)}
    >
      <label className="block">
        <span className="font-medium">Search</span>
        <input
          type="search"
          name="q"
          defaultValue={filters.q}
          maxLength={40}
          placeholder="Name or character"
          className={`${inputClass} mt-2`}
        />
      </label>
      <label className="mt-4 block">
        <span className="font-medium">Sort by</span>
        <select
          name="sort"
          defaultValue={filters.sort}
          className={`${inputClass} mt-2`}
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>

      {GROUPS.map((group) => {
        const inGroup = defs.filter(
          (d) => d.group === group && d.options.length > 0,
        );
        const groupUsed =
          inGroup.some((d) => used(d) > 0) ||
          (group === "Character" && filters.alts) ||
          (group === "How they play" && (filters.teach || filters.learn)) ||
          (group === "About them" && !!(filters.country || filters.state));
        return (
          <details
            key={group}
            open={group === "Character" || groupUsed}
            className="group mt-3 border-t border-slate-400/10 pt-1"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-[family-name:var(--font-display)] font-semibold [&::-webkit-details-marker]:hidden">
              <span>{group}</span>
              <span
                aria-hidden="true"
                className="text-xl leading-none text-muted transition-transform group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <div className="pb-2">
              {inGroup.map((def) => (
                <fieldset key={def.param} className="mt-3 min-w-0">
                  <legend className="mb-2 text-sm text-muted">
                    {def.label}
                  </legend>
                  <Chips
                    name={def.param}
                    options={def.options}
                    selected={filters.picks[def.param] ?? []}
                    multiple
                  />
                </fieldset>
              ))}
              {group === "Character" ? (
                <div className="mt-2">
                  <Tick
                    name="alts"
                    label="Include alts"
                    checked={filters.alts}
                  />
                </div>
              ) : null}
              {group === "How they play" ? (
                <div className="mt-2">
                  <Tick
                    name="teach"
                    label="Willing to teach"
                    checked={filters.teach}
                  />
                  <Tick
                    name="learn"
                    label="Looking for a mentor"
                    checked={filters.learn}
                  />
                </div>
              ) : null}
              {group === "About them" ? (
                <>
                  <label className="mt-3 block">
                    <span className="text-sm text-muted">Country</span>
                    <select
                      name="country"
                      defaultValue={filters.country}
                      className={`${inputClass} mt-2`}
                    >
                      <option value="">Any country</option>
                      {countries.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="mt-3 block">
                    <span className="text-sm text-muted">State or region</span>
                    <input
                      type="text"
                      name="state"
                      defaultValue={filters.state}
                      maxLength={56}
                      placeholder="For example Florida"
                      className={`${inputClass} mt-2`}
                    />
                  </label>
                </>
              ) : null}
            </div>
          </details>
        );
      })}

      <div className="sticky bottom-24 mt-4 flex gap-2 rounded-full bg-slate-950/85 p-1.5 backdrop-blur lg:static lg:bg-transparent lg:p-0">
        <button type="submit" className="btn-primary flex-1">
          Show results
        </button>
        <Link href="/discover" className="btn-secondary">
          Clear
        </Link>
      </div>
    </form>
  );
}
