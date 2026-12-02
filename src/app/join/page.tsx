import { Suspense } from "react";
import { redirect } from "next/navigation";
import { signOut } from "@/app/auth/actions";
import { Shield } from "@/components/brand";
import { Chips, Field, SaveButton, inputClass } from "@/components/form";
import { getSql } from "@/db/client";
import { requireViewer } from "@/lib/auth";
import { loadGames } from "@/lib/profile/data";
import { timed } from "@/lib/query-stats";
import { chooseNameAndGame, confirmAge } from "./actions";

export const metadata = { title: "Join · Guildzy" };

const ERRORS: Record<string, string> = {
  terms: "Please accept the terms to continue.",
  adult:
    "Guildzy is for players aged 18 and over. Please confirm your age to continue.",
  name: "Choose a display name of 3 to 24 letters or numbers.",
  game: "Please pick a game.",
  unavailable:
    "Something went wrong on our side. Please try again in a moment.",
};

export default function JoinPage({ searchParams }: PageProps<"/join">) {
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-12">
      <section className="glass w-full max-w-md p-8">
        <div className="flex justify-center">
          <Shield />
        </div>
        <Suspense
          fallback={
            <h1 className="mt-6 text-center text-2xl font-bold">
              Join Guildzy
            </h1>
          }
        >
          <Steps searchParams={searchParams} />
        </Suspense>
      </section>
    </main>
  );
}

async function Steps({
  searchParams,
}: Pick<PageProps<"/join">, "searchParams">) {
  const viewer = await requireViewer();
  if (viewer.joined) redirect("/profile");
  const { error } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;
  const notice = message ? (
    <p
      role="alert"
      className="mt-5 rounded-xl border border-white/10 bg-slate-950/50 p-3 text-sm"
    >
      {message}
    </p>
  ) : null;

  if (!viewer.ageChecked) {
    return (
      <>
        <h1 className="mt-6 text-center text-2xl font-bold">Join Guildzy</h1>
        <p className="mt-2 text-center text-muted">
          Step 1 of 2 · Two quick things first.
        </p>
        {notice}
        <form action={confirmAge}>
          <Field label="Are you over 18?" hint="Guildzy is for adults only.">
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                name="adult"
                required
                className="h-5 w-5 shrink-0 accent-blue-500"
              />
              <span>Yes, I am 18 or older</span>
            </label>
          </Field>
          <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="terms"
              required
              className="mt-1 h-5 w-5 shrink-0 accent-blue-500"
            />
            <span>
              I agree to treat other players with respect and to the beta terms:
              this is an invite-only test, features will change, and my profile
              can be removed if I harass anyone.
            </span>
          </label>
          <SaveButton>Continue</SaveButton>
        </form>
        <SignOut email={viewer.email} />
      </>
    );
  }

  const sql = getSql();
  const games = sql ? await timed(() => loadGames(sql)) : [];
  return (
    <>
      <h1 className="mt-6 text-center text-2xl font-bold">Almost in</h1>
      <p className="mt-2 text-center text-muted">
        Step 2 of 2 · This is all it takes to join.
      </p>
      {notice}
      <form action={chooseNameAndGame}>
        <Field
          label="Display name"
          hint="The name other players see. 3 to 24 characters."
        >
          <input
            type="text"
            name="display_name"
            required
            minLength={3}
            maxLength={24}
            autoComplete="nickname"
            className={inputClass}
            aria-label="Display name"
          />
        </Field>
        <Field label="Your main game">
          <Chips
            name="game"
            options={games.map((g) => ({ value: g.slug, label: g.name }))}
            selected={games.length === 1 ? [games[0].slug] : []}
            required
          />
        </Field>
        <SaveButton>Join Guildzy</SaveButton>
      </form>
      <SignOut email={viewer.email} />
    </>
  );
}

function SignOut({ email }: { email: string }) {
  return (
    <form
      action={signOut}
      className="mt-6 border-t border-slate-400/10 pt-4 text-center text-sm text-muted"
    >
      <p className="break-words">Signed in as {email}</p>
      <button type="submit" className="mt-1 min-h-11 px-3 underline">
        Sign out
      </button>
    </form>
  );
}
