import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { requireViewer } from "@/lib/auth";

export default function DiscoverPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 py-8">
      <header className="flex flex-wrap items-center gap-2">
        <span className="text-2xl font-bold tracking-tight">Guildzy</span>
        <span className="rounded-full border border-accent px-2 py-0.5 text-xs font-semibold tracking-widest text-accent">
          BETA
        </span>
      </header>
      <Suspense fallback={<p className="mt-8 text-muted">Loading…</p>}>
        <Shell />
      </Suspense>
    </main>
  );
}

async function Shell() {
  const viewer = await requireViewer();
  return (
    <section className="mt-8 rounded-2xl border border-line bg-card p-6">
      <h1 className="text-xl font-semibold">You&apos;re in</h1>
      <p className="mt-2 break-words text-muted">
        Signed in as {viewer.email}
        {viewer.role === "super_admin" ? " · Super Admin" : ""}
        {viewer.role === "admin" ? " · Admin" : ""}
      </p>
      <p className="mt-4 text-muted">
        Guilds and players will appear here. Profiles are next.
      </p>
      <form action={signOut} className="mt-6">
        <button
          type="submit"
          className="min-h-11 rounded-full border border-line px-5 py-2 font-semibold"
        >
          Sign out
        </button>
      </form>
    </section>
  );
}
