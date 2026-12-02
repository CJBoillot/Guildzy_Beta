import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <section className="w-full max-w-md rounded-2xl border border-line bg-card p-8 text-center">
        <p className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-3xl font-bold tracking-tight">Guildzy</span>
          <span className="rounded-full border border-accent px-2 py-0.5 text-xs font-semibold tracking-widest text-accent">
            BETA
          </span>
        </p>
        <h1 className="mt-6 text-xl font-semibold">Guildzy is being rebuilt</h1>
        <p className="mt-3 text-muted">
          A faster way for World of Warcraft: Forever players to find the right
          guild and the right people to play with. Invites open soon.
        </p>
        <Link
          href="/sign-in"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-6 py-3 font-semibold text-white"
        >
          Invited? Sign in
        </Link>
      </section>
    </main>
  );
}
