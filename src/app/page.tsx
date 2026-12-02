import Link from "next/link";
import { Shield } from "@/components/brand";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <section className="w-full max-w-md rounded-2xl border border-line bg-card p-8 text-center">
        <Shield />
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
