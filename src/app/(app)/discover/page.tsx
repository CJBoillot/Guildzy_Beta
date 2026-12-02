import { Suspense } from "react";
import { requireViewer } from "@/lib/auth";

export const metadata = { title: "Discover · Guildzy" };

export default function DiscoverPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Discover</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Empty />
      </Suspense>
    </>
  );
}

async function Empty() {
  await requireViewer();
  return (
    <section className="glass mt-6 p-6 md:p-8">
      <h2 className="text-xl font-semibold">Nobody to show yet</h2>
      <p className="mt-2 text-muted">
        Guilds and players will appear here once profiles open. That is the next
        thing being built.
      </p>
    </section>
  );
}
