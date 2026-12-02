import Link from "next/link";
import { completeness } from "@/lib/profile/completeness";
import {
  AGE_BRACKETS,
  ENJOYS,
  EXPERIENCE,
  GENDER,
  GROUP_SIZES,
  LOOKING_FOR,
  VOICE,
  labelOf,
} from "@/lib/profile/lists";
import type { Answers, Character, GameDef, Profile } from "@/lib/profile/types";

const heading = "text-xl font-bold";
const eyebrow = "text-xs font-semibold tracking-[0.12em] text-muted";

function optionLabels(
  game: GameDef | undefined,
  key: string,
  answer: Answers[string] | undefined,
) {
  if (answer === undefined) return [];
  const field = game?.fields.find((f) => f.key === key);
  const picked = Array.isArray(answer) ? answer : [answer];
  return picked.map(
    (v) => field?.options.find((o) => o.value === v)?.label ?? v,
  );
}

/** "Priest · Healer · Alliance · Normal" from a character's answers. */
export function characterLine(
  game: GameDef | undefined,
  details: Answers,
): string {
  if (!game) return "";
  return game.fields
    .filter((f) => f.scope === "character")
    .flatMap(
      (f) => optionLabels(game, f.key, details[f.key]).join(" and ") || [],
    )
    .join(" · ");
}

export function characterName(c: Pick<Character, "firstName" | "surname">) {
  return c.surname ? `${c.firstName} ${c.surname}` : c.firstName;
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-slate-400/10 py-2.5">
      <span className="text-muted">{label}</span>
      <span className="min-w-0 text-right font-medium break-words">
        {children}
      </span>
    </div>
  );
}

function ChipList({ items }: { items: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <span key={i} className="chip">
          {i}
        </span>
      ))}
    </div>
  );
}

function Meter({
  left,
  right,
  value,
}: {
  left: string;
  right: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 py-2 text-sm">
      <span className="w-24 shrink-0">{left}</span>
      <span
        role="img"
        aria-label={`${left} to ${right}: ${value} out of 100`}
        className="relative h-1 min-w-0 flex-1 rounded bg-slate-400/25"
      >
        <span
          className="absolute inset-y-0 left-0 rounded bg-blue-500"
          style={{ width: `${value}%` }}
        />
        <span
          className="absolute -top-1.5 h-4 w-4 -translate-x-1/2 rounded-full bg-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.9)]"
          style={{ left: `${value}%` }}
        />
      </span>
      <span className="w-24 shrink-0 text-right">{right}</span>
    </div>
  );
}

function TierBar({
  tag,
  name,
  tier,
  color,
}: {
  tag: string;
  name: string;
  tier: {
    points: number;
    of: number;
    items: { label: string; done: boolean }[];
  };
  color: string;
}) {
  const pct = Math.round((tier.points / tier.of) * 100);
  const left = tier.items.filter((i) => !i.done).length;
  return (
    <div className="border-t border-slate-400/10 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">
          <span style={{ color }}>{tag}</span> · {name}
        </span>
        <span className="text-sm text-muted">
          {tier.points} of {tier.of}
        </span>
      </div>
      <div
        role="img"
        aria-label={`${tag} ${pct} percent`}
        className="mt-2 h-1.5 rounded bg-slate-400/20"
      >
        <div
          className="h-full rounded"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <p className="mt-1.5 text-sm text-muted">
        {left === 0 ? "Complete" : `${left} to go`}
      </p>
    </div>
  );
}

export function ProfileView({
  profile,
  games,
  isOwner,
  actions,
}: {
  profile: Profile;
  games: GameDef[];
  isOwner: boolean;
  /** Friend, message, block and report controls, for another player's page. */
  actions?: React.ReactNode;
}) {
  const mainGame = profile.games.find((g) => g.isMain) ?? profile.games[0];
  const gameDef = games.find((g) => g.id === mainGame?.gameId);
  const characters = profile.characters.filter(
    (c) => c.gameId === mainGame?.gameId,
  );
  const main = characters.find((c) => c.isMain);
  const progress = isOwner ? completeness(profile) : null;
  const region = optionLabels(gameDef, "region", mainGame?.details.region)[0];
  const modes = optionLabels(gameDef, "modes", mainGame?.details.modes);
  const experience = labelOf(EXPERIENCE, mainGame?.experience);
  const lookingFor = (mainGame?.lookingFor ?? []).map(
    (v) => labelOf(LOOKING_FOR, v) ?? v,
  );
  const enjoys = profile.enjoys.map((v) => labelOf(ENJOYS, v) ?? v);
  const sizes = profile.groupSizes.map((v) => labelOf(GROUP_SIZES, v) ?? v);
  const mentoring = [
    profile.mentorTeach ? "Willing to teach" : null,
    profile.mentorLearn ? "Looking for a mentor" : null,
  ].filter((v): v is string => !!v);
  const headlineChips = [
    experience,
    ...lookingFor.map((l) => `Looking for: ${l}`),
    ...mentoring,
  ].filter((v): v is string => !!v);
  const edit = (hash: string, text = "Edit") =>
    isOwner ? (
      <Link
        href={`/profile/edit#${hash}`}
        className="btn-secondary shrink-0 text-sm"
      >
        {text}
      </Link>
    ) : null;

  const meter = progress ? (
    <section className="glass p-6">
      <h2 className={heading}>
        Profile <span className="text-green-400">{progress.percent}%</span>{" "}
        complete
      </h2>
      <div className="mt-4 mb-3 flex items-center gap-4">
        <div
          role="img"
          aria-label={`${progress.percent} percent`}
          className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full shadow-[0_0_24px_-6px_rgba(34,197,94,0.8)]"
          style={{
            background: `conic-gradient(#22c55e ${progress.percent}%, rgba(148,163,184,0.2) 0)`,
          }}
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#111a2e] font-[family-name:var(--font-display)] text-lg font-bold">
            {progress.percent}%
          </span>
        </div>
        <p className="leading-snug text-muted">
          Fuller profiles rank higher in Discover.
          {progress.next
            ? ` Next: ${progress.next.label.toLowerCase()}.`
            : " You're all set."}
        </p>
      </div>
      <TierBar tag="T1" name="Joined" tier={progress.t1} color="#4ade80" />
      <TierBar
        tag="T2"
        name="Search basics"
        tier={progress.t2}
        color="#60a5fa"
      />
      <TierBar tag="T3" name="Extras" tier={progress.t3} color="#fbbf24" />
      {progress.next ? (
        <Link href="/profile/edit" className="btn-primary mt-4 w-full">
          {progress.t2.points < progress.t2.of
            ? "Finish Tier 2"
            : "Finish Tier 3"}
        </Link>
      ) : null}
    </section>
  ) : null;

  return (
    <div className="mt-2 grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-5">
        <section className="glass p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-5">
            <span
              aria-hidden="true"
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-slate-900 font-[family-name:var(--font-display)] text-4xl font-bold uppercase shadow-[0_0_0_3px_#3b82f6,0_0_32px_-2px_rgba(59,130,246,0.85)]"
            >
              {profile.displayName.charAt(0)}
            </span>
            <div className="min-w-0 flex-1 basis-56">
              <h1 className="text-3xl leading-tight font-bold break-words">
                {profile.displayName}
              </h1>
              <p className="mt-1 text-muted break-words">
                @{profile.handle}
                {profile.pronouns ? ` · ${profile.pronouns}` : ""}
              </p>
              <p className="mt-2 text-lg break-words">
                {main
                  ? `Main: ${characterName(main)} · ${characterLine(gameDef, main.details)}`
                  : gameDef
                    ? `Plays ${gameDef.name}`
                    : ""}
              </p>
              {headlineChips.length > 0 ? (
                <div className="mt-3">
                  <ChipList items={headlineChips} />
                </div>
              ) : null}
            </div>
          </div>
          {profile.bio ? (
            <p className="mt-5 leading-relaxed whitespace-pre-line text-muted">
              {profile.bio}
            </p>
          ) : null}
          {actions ? <div className="mt-5">{actions}</div> : null}
        </section>

        <div className="lg:hidden">{meter}</div>

        {gameDef ? (
          <section className="glass p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className={eyebrow}>GAME</p>
                <h2 className={heading}>{gameDef.name}</h2>
              </div>
              {edit("game")}
            </div>
            <div className="mt-3">
              {experience ? (
                <Row label="Experience in this game">{experience}</Row>
              ) : null}
              {region ? <Row label="Region">{region}</Row> : null}
              {isOwner && !region ? (
                <Row label="Region">Not set yet</Row>
              ) : null}
            </div>
            {lookingFor.length > 0 ? (
              <>
                <p className="mt-4 mb-2 text-sm text-muted">Looking for</p>
                <ChipList items={lookingFor} />
              </>
            ) : null}
            {modes.length > 0 ? (
              <>
                <p className="mt-4 mb-2 text-sm text-muted">What I play here</p>
                <ChipList items={modes} />
              </>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">Characters</h3>
              {edit(
                "characters",
                characters.length ? "Manage" : "Add a character",
              )}
            </div>
            {characters.length === 0 ? (
              <p className="mt-2 text-muted">
                {isOwner
                  ? "No characters yet. Add your main so players can see your class and role."
                  : "No characters added yet."}
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2.5">
                {characters.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center gap-3.5 rounded-2xl border border-slate-400/10 bg-slate-950/40 px-3.5 py-3"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900 font-bold uppercase ${
                        c.isMain
                          ? "shadow-[0_0_0_2px_#3b82f6,0_0_18px_-2px_rgba(59,130,246,0.8)]"
                          : "shadow-[0_0_0_1px_rgba(148,163,184,0.35)]"
                      }`}
                    >
                      {c.firstName.charAt(0)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">
                        {characterName(c)}
                      </span>
                      <span className="block text-sm text-muted">
                        {characterLine(gameDef, c.details)}
                      </span>
                    </span>
                    <span
                      className={
                        c.isMain
                          ? "shrink-0 rounded-full border border-green-400/60 px-2.5 py-0.5 text-xs font-semibold tracking-wider text-green-400"
                          : "shrink-0 rounded-full border border-slate-400/25 px-2.5 py-0.5 text-xs text-muted"
                      }
                    >
                      {c.isMain ? "MAIN" : "Alt"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {enjoys.length + sizes.length + mentoring.length > 0 || isOwner ? (
          <section className="glass p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className={eyebrow}>ACROSS ALL GAMES</p>
                <h2 className={heading}>How I play</h2>
              </div>
              {edit("extras")}
            </div>
            {enjoys.length > 0 ? (
              <>
                <p className="mt-4 mb-2 text-sm text-muted">I enjoy</p>
                <ChipList items={enjoys} />
              </>
            ) : null}
            {sizes.length > 0 ? (
              <>
                <p className="mt-4 mb-2 text-sm text-muted">Group size</p>
                <ChipList items={sizes} />
              </>
            ) : null}
            {mentoring.length > 0 ? (
              <>
                <p className="mt-4 mb-2 text-sm text-muted">Mentoring</p>
                <ChipList items={mentoring} />
              </>
            ) : null}
            {enjoys.length + sizes.length + mentoring.length === 0 ? (
              <p className="mt-3 text-muted">Nothing here yet.</p>
            ) : null}
          </section>
        ) : null}

        {profile.style || isOwner ? (
          <section className="glass p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className={heading}>Play style</h2>
              {edit("about")}
            </div>
            {profile.style ? (
              <div className="mt-3">
                <Meter
                  left="Competitive"
                  right="Casual"
                  value={profile.style.competitive}
                />
                <Meter
                  left="Quiet"
                  right="Talkative"
                  value={profile.style.talkative}
                />
                <Meter
                  left="Serious"
                  right="Silly"
                  value={profile.style.silly}
                />
              </div>
            ) : (
              <p className="mt-3 text-muted">Not set yet.</p>
            )}
          </section>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <div className="hidden lg:block">{meter}</div>

        {profile.gender ||
        profile.ageBracket ||
        profile.voice ||
        profile.discord ||
        isOwner ? (
          <section className="glass p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 className={heading}>About</h2>
              {edit("about")}
            </div>
            <div className="mt-3">
              {profile.gender ? (
                <Row label="Gender">
                  {labelOf(GENDER, profile.gender)}
                  {isOwner ? <Hidden profile={profile} field="gender" /> : null}
                </Row>
              ) : null}
              {profile.ageBracket ? (
                <Row label="Age">
                  {labelOf(AGE_BRACKETS, profile.ageBracket)}
                  {isOwner ? (
                    <Hidden profile={profile} field="age_bracket" />
                  ) : null}
                </Row>
              ) : null}
              {profile.voice ? (
                <Row label="Voice chat">{labelOf(VOICE, profile.voice)}</Row>
              ) : null}
              {profile.discord ? (
                <Row label="Discord">
                  {profile.discord}
                  {isOwner ? (
                    <Hidden profile={profile} field="discord" />
                  ) : null}
                </Row>
              ) : null}
              {profile.country || profile.state ? (
                <Row label="Location">
                  {[profile.state, profile.country].filter(Boolean).join(", ")}
                  {isOwner ? (
                    <Hidden profile={profile} field="location" />
                  ) : null}
                </Row>
              ) : null}
              <Row label="Member since">
                {new Date(profile.joinedAt).toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </Row>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}

/** Shown to the owner only: who else can see this field. */
function Hidden({ profile, field }: { profile: Profile; field: string }) {
  const label = profile.hidden.includes(field)
    ? "Only me"
    : profile.friendsOnly.includes(field)
      ? "Friends only"
      : null;
  if (!label) return null;
  return (
    <span className="ml-2 rounded-full border border-slate-400/25 px-2 py-0.5 text-xs font-normal text-muted">
      {label}
    </span>
  );
}
