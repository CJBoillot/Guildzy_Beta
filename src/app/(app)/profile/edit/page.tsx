import { Avatar } from "@/components/avatar";
import { PicturePicker } from "@/components/picture-picker";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Chips,
  Field,
  HideToggle,
  SaveButton,
  Scale,
  inputClass,
} from "@/components/form";
import { characterLine, characterName } from "@/components/profile-view";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { loadGames, loadProfile } from "@/lib/profile/data";
import {
  AGE_BRACKETS,
  ENJOYS,
  EXPERIENCE,
  GENDER,
  GROUP_SIZES,
  LOOKING_FOR,
  VOICE,
} from "@/lib/profile/lists";
import type { Answers, GameField } from "@/lib/profile/types";
import { timed } from "@/lib/query-stats";
import {
  addCharacter,
  makeMain,
  removeCharacter,
  saveAbout,
  saveExtras,
  saveGame,
} from "../actions";
import { setOnline } from "../../social/actions";

export const metadata = { title: "Edit profile · Guildzy" };

const ERRORS: Record<string, string> = {
  unavailable:
    "Something went wrong on our side. Please try again in a moment.",
  game: "That game isn't available.",
  picture: "That avatar isn't available. Please pick again.",
  choices: "One of those choices isn't available any more. Please pick again.",
  character_name:
    "Character names are 2 to 24 letters. The surname is optional.",
  character_fields:
    "Please pick a class, role, faction and ruleset for the character.",
  character: "That character couldn't be found.",
  too_many: "You've reached the limit of 12 characters for this game.",
};
const SAVED: Record<string, string> = {
  about: "Saved.",
  game: "Game details saved.",
  characters: "Characters updated.",
  extras: "Saved.",
  picture: "Profile picture updated.",
};

export default function EditProfilePage({
  searchParams,
}: PageProps<"/profile/edit">) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Edit profile</h1>
        <Link href="/profile" className="btn-secondary">
          Back to profile
        </Link>
      </div>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Forms searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function answerList(answer: Answers[string] | undefined): string[] {
  return answer === undefined ? [] : Array.isArray(answer) ? answer : [answer];
}

function GameFieldInput({
  field,
  answer,
}: {
  field: GameField;
  answer?: Answers[string];
}) {
  const picked = answerList(answer);
  // A choice the admin has since hidden stays selectable for players who have it.
  const options = field.options.filter(
    (o) => !o.hidden || picked.includes(o.value),
  );
  return (
    <Field label={field.label}>
      <Chips
        name={`f_${field.key}`}
        options={options}
        selected={picked}
        multiple={field.kind === "multi"}
      />
    </Field>
  );
}

async function Forms({
  searchParams,
}: Pick<PageProps<"/profile/edit">, "searchParams">) {
  const viewer = await requireMember();
  const sql = getSql();
  if (!sql) notFound();
  const [profile, games, query] = await Promise.all([
    timed(() => loadProfile(sql, { id: viewer.id })),
    timed(() => loadGames(sql)),
    searchParams,
  ]);
  if (!profile) notFound();
  const error =
    typeof query.error === "string" ? ERRORS[query.error] : undefined;
  const characterError =
    typeof query.error === "string" &&
    ["character_name", "character_fields", "too_many"].includes(query.error);
  const saved =
    typeof query.saved === "string" ? SAVED[query.saved] : undefined;
  const mainGame = profile.games.find((g) => g.isMain) ?? profile.games[0];
  const game = games.find((g) => g.id === mainGame?.gameId);
  const characters = profile.characters.filter((c) => c.gameId === game?.id);
  const style = profile.style ?? { competitive: 50, talkative: 50, silly: 50 };
  const yn = (v: boolean | null) => (v === null ? [] : [v ? "yes" : "no"]);
  const YES_NO = [
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
  ];

  return (
    <>
      {error ? (
        <p role="alert" className="glass mt-5 border-orange-400/40 p-4">
          {error}
        </p>
      ) : null}
      {saved && !error ? (
        <p
          role="status"
          className="glass mt-5 border-green-400/40 p-4 text-green-300"
        >
          {saved}
        </p>
      ) : null}

      <section id="picture" className="glass mt-5 scroll-mt-4 p-6">
        <p className="text-xs font-semibold tracking-[0.12em] text-muted">
          TIER 2
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar
            id={profile.id}
            name={profile.displayName}
            avatar={profile.avatar}
            size="xl"
          />
          <div className="min-w-0 flex-1 basis-48">
            <h2 className="text-xl font-bold">Profile picture</h2>
            <p className="mt-1 text-muted">
              Everyone on Guildzy can see your picture. Use your own or one of
              ours.
            </p>
          </div>
        </div>
        <PicturePicker current={profile.avatar} />
      </section>

      {game && mainGame ? (
        <section id="characters" className="glass mt-5 scroll-mt-4 p-6">
          <p className="text-xs font-semibold tracking-[0.12em] text-muted">
            TIER 2 · {game.name.toUpperCase()}
          </p>
          <h2 className="text-xl font-bold">Characters</h2>
          <p className="mt-1 text-muted">
            Your main decides the class and role other players see first. Alts
            are optional.
          </p>
          {characters.length > 0 ? (
            <ul className="mt-4 flex flex-col gap-2.5">
              {characters.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-400/10 bg-slate-950/40 px-3.5 py-3"
                >
                  <span className="min-w-0 flex-1 basis-48">
                    <span className="block font-semibold break-words">
                      {characterName(c)}
                      {c.isMain ? (
                        <span className="ml-2 text-xs font-semibold tracking-wider text-green-400">
                          MAIN
                        </span>
                      ) : null}
                    </span>
                    <span className="block text-sm text-muted">
                      {characterLine(game, c.details)}
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-2">
                    {!c.isMain ? (
                      <form action={makeMain}>
                        <input type="hidden" name="character_id" value={c.id} />
                        <button type="submit" className="btn-secondary text-sm">
                          Make main
                        </button>
                      </form>
                    ) : null}
                    <form action={removeCharacter}>
                      <input type="hidden" name="character_id" value={c.id} />
                      <button
                        type="submit"
                        aria-label={`Remove ${characterName(c)}`}
                        className="inline-flex min-h-11 items-center rounded-full border border-slate-400/25 px-4 text-sm text-muted hover:text-ink"
                      >
                        Remove
                      </button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          {/* Collapsed behind a small "+" once there is a main character.
              A plain <details>, so it works without JavaScript. */}
          <details
            className="group mt-3"
            open={characters.length === 0 || characterError}
          >
            <summary className="flex cursor-pointer list-none justify-end [&::-webkit-details-marker]:hidden">
              <span className="btn-secondary min-w-11 gap-2 px-3 text-sm md:px-4">
                <span
                  aria-hidden="true"
                  className="text-xl leading-none transition-transform group-open:rotate-45"
                >
                  +
                </span>
                <span className="sr-only md:not-sr-only">
                  {characters.length === 0
                    ? "Add your main character"
                    : "Add another character"}
                </span>
              </span>
            </summary>
            <form
              action={addCharacter}
              className="mt-3 border-t border-slate-400/10 pt-2"
            >
              <input type="hidden" name="game_id" value={game.id} />
              <div className="flex flex-wrap gap-3">
                <div className="min-w-0 flex-1 basis-40">
                  <Field label="First name">
                    <input
                      type="text"
                      name="first_name"
                      required
                      minLength={2}
                      maxLength={24}
                      className={inputClass}
                      aria-label="Character first name"
                    />
                  </Field>
                </div>
                <div className="min-w-0 flex-1 basis-40">
                  <Field label="Surname (optional)">
                    <input
                      type="text"
                      name="surname"
                      maxLength={24}
                      className={inputClass}
                      aria-label="Character surname"
                    />
                  </Field>
                </div>
              </div>
              {game.fields
                .filter((f) => f.scope === "character")
                .map((f) => (
                  <GameFieldInput key={f.key} field={f} />
                ))}
              <SaveButton>Add character</SaveButton>
            </form>
          </details>
        </section>
      ) : null}

      {game && mainGame ? (
        <section id="game" className="glass mt-5 scroll-mt-4 p-6">
          <p className="text-xs font-semibold tracking-[0.12em] text-muted">
            TIER 2 · {game.name.toUpperCase()}
          </p>
          <h2 className="text-xl font-bold">Game details</h2>
          <form action={saveGame}>
            <input type="hidden" name="game_id" value={game.id} />
            {game.fields
              .filter((f) => f.scope === "game" && f.key === "region")
              .map((f) => (
                <div key={f.key}>
                  <GameFieldInput field={f} answer={mainGame.details[f.key]} />
                  <HideToggle
                    field="region"
                    label="region"
                    hidden={profile.hidden}
                    friendsOnly={profile.friendsOnly}
                  />
                </div>
              ))}
            <Field
              label="Experience in this game"
              hint="Your own judgement. Shown as your own claim."
            >
              <Chips
                name="experience"
                options={EXPERIENCE}
                selected={mainGame.experience ? [mainGame.experience] : []}
              />
              <ul className="mt-2 text-sm text-muted">
                {EXPERIENCE.map((e) => (
                  <li key={e.value}>
                    <span className="text-ink">{e.label}:</span> {e.hint}
                  </li>
                ))}
              </ul>
            </Field>
            <HideToggle
              field="experience"
              label="experience"
              hidden={profile.hidden}
              friendsOnly={profile.friendsOnly}
            />
            <Field label="Looking for">
              <Chips
                name="looking_for"
                options={LOOKING_FOR}
                selected={mainGame.lookingFor}
                multiple
              />
            </Field>
            <HideToggle
              field="looking_for"
              label="looking-for list"
              hidden={profile.hidden}
              friendsOnly={profile.friendsOnly}
            />
            {game.fields
              .filter((f) => f.scope === "game" && f.key !== "region")
              .map((f) => (
                <GameFieldInput
                  key={f.key}
                  field={f}
                  answer={mainGame.details[f.key]}
                />
              ))}
            <SaveButton>Save game details</SaveButton>
          </form>
        </section>
      ) : null}

      <section id="about" className="glass mt-5 scroll-mt-4 p-6">
        <p className="text-xs font-semibold tracking-[0.12em] text-muted">
          TIER 2
        </p>
        <h2 className="text-xl font-bold">About you</h2>
        <form action={saveAbout}>
          <Field
            label="Gender"
            hint="Separate from pronouns. Hidden from other players unless you choose to show it."
          >
            <Chips
              name="gender"
              options={GENDER}
              selected={profile.gender ? [profile.gender] : []}
            />
          </Field>
          <HideToggle
            field="gender"
            label="gender"
            hidden={profile.hidden}
            friendsOnly={profile.friendsOnly}
          />
          <Field
            label="Age range"
            hint="Pick a range. Guildzy never asks for your exact age, and this stays hidden unless you choose to show it."
          >
            <Chips
              name="age_bracket"
              options={AGE_BRACKETS}
              selected={profile.ageBracket ? [profile.ageBracket] : []}
            />
          </Field>
          <HideToggle
            field="age_bracket"
            label="age range"
            hidden={profile.hidden}
            friendsOnly={profile.friendsOnly}
          />
          <Field label="Play style" hint="Drag each one to where you sit.">
            <Scale
              name="style_competitive"
              left="Competitive"
              right="Casual"
              value={style.competitive}
            />
            <Scale
              name="style_talkative"
              left="Quiet"
              right="Talkative"
              value={style.talkative}
            />
            <Scale
              name="style_silly"
              left="Serious"
              right="Silly"
              value={style.silly}
            />
            <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-muted">
              <input
                type="checkbox"
                name="style_set"
                defaultChecked={!!profile.style}
                className="h-5 w-5 shrink-0 accent-blue-500"
              />
              <span>I&apos;ve set my play style (untick to clear it)</span>
            </label>
          </Field>
          <HideToggle
            field="play_style"
            label="play style"
            hidden={profile.hidden}
            friendsOnly={profile.friendsOnly}
          />
          <SaveButton>Save about you</SaveButton>
        </form>
      </section>

      <section id="extras" className="glass mt-5 scroll-mt-4 p-6">
        <p className="text-xs font-semibold tracking-[0.12em] text-muted">
          TIER 3 · ACROSS ALL GAMES
        </p>
        <h2 className="text-xl font-bold">Extras</h2>
        <form action={saveExtras}>
          <Field label="Short bio" hint="Up to 280 characters.">
            <textarea
              name="bio"
              rows={3}
              maxLength={280}
              defaultValue={profile.bio ?? ""}
              className={inputClass}
              aria-label="Short bio"
            />
          </Field>
          <HideToggle
            field="bio"
            label="bio"
            hidden={profile.hidden}
            friendsOnly={profile.friendsOnly}
          />
          <Field label="I enjoy">
            <Chips
              name="enjoys"
              options={ENJOYS}
              selected={profile.enjoys}
              multiple
            />
          </Field>
          <Field label="Group size">
            <Chips
              name="group_sizes"
              options={GROUP_SIZES}
              selected={profile.groupSizes}
              multiple
            />
          </Field>
          <Field label="Willing to teach newer players?">
            <Chips
              name="mentor_teach"
              options={YES_NO}
              selected={yn(profile.mentorTeach)}
            />
          </Field>
          <Field label="Looking for a mentor?">
            <Chips
              name="mentor_learn"
              options={YES_NO}
              selected={yn(profile.mentorLearn)}
            />
          </Field>
          <Field label="Voice chat">
            <Chips
              name="voice"
              options={VOICE}
              selected={profile.voice ? [profile.voice] : []}
            />
          </Field>
          <HideToggle
            field="voice"
            label="voice chat preference"
            hidden={profile.hidden}
            friendsOnly={profile.friendsOnly}
          />
          <Field label="Pronouns (optional)">
            <input
              type="text"
              name="pronouns"
              maxLength={24}
              defaultValue={profile.pronouns ?? ""}
              className={inputClass}
              aria-label="Pronouns"
            />
          </Field>
          <HideToggle
            field="pronouns"
            label="pronouns"
            hidden={profile.hidden}
            friendsOnly={profile.friendsOnly}
          />
          <Field label="Discord handle (optional)">
            <input
              type="text"
              name="discord"
              maxLength={40}
              defaultValue={profile.discord ?? ""}
              className={inputClass}
              aria-label="Discord handle"
            />
          </Field>
          <HideToggle
            field="discord"
            label="Discord handle"
            hidden={profile.hidden}
            friendsOnly={profile.friendsOnly}
          />
          <Field
            label="Where you are (optional)"
            hint="Country and state help players find others nearby. Your zip or postal code is never shown to anyone."
          >
            <div className="flex flex-wrap gap-3">
              <input
                type="text"
                name="country"
                maxLength={56}
                placeholder="Country"
                autoComplete="country-name"
                defaultValue={profile.country ?? ""}
                className={`${inputClass} flex-1 basis-40`}
                aria-label="Country"
              />
              <input
                type="text"
                name="state"
                maxLength={56}
                placeholder="State or region"
                autoComplete="address-level1"
                defaultValue={profile.state ?? ""}
                className={`${inputClass} flex-1 basis-40`}
                aria-label="State or region"
              />
              <input
                type="text"
                name="postal_code"
                maxLength={12}
                placeholder="Zip or postal code"
                autoComplete="postal-code"
                defaultValue={profile.postalCode ?? ""}
                className={`${inputClass} flex-1 basis-40`}
                aria-label="Zip or postal code"
              />
            </div>
          </Field>
          <HideToggle
            field="location"
            label="country and state"
            hidden={profile.hidden}
            friendsOnly={profile.friendsOnly}
          />
          <Field label="Alts">
            <HideToggle
              field="alts"
              label="alts"
              hidden={profile.hidden}
              friendsOnly={profile.friendsOnly}
            />
          </Field>
          <SaveButton>Save extras</SaveButton>
        </form>
      </section>

      <section id="messaging" className="glass mt-5 scroll-mt-4 p-6">
        <h2 className="text-xl font-bold">Messaging</h2>
        <form action={setOnline}>
          <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              name="show_online"
              defaultChecked={profile.showOnline}
              className="h-5 w-5 shrink-0 accent-blue-500"
            />
            <span>
              Show friends when I&apos;m online and when I was last here
            </span>
          </label>
          <SaveButton>Save</SaveButton>
        </form>
      </section>
    </>
  );
}
