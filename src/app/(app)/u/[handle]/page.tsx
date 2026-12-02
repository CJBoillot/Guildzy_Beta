import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ProfileView } from "@/components/profile-view";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { loadGames, loadProfile } from "@/lib/profile/data";
import { visibleTo } from "@/lib/profile/privacy";
import { timed } from "@/lib/query-stats";

export const metadata = { title: "Player · Guildzy" };

export default function PlayerPage({ params }: PageProps<"/u/[handle]">) {
  return (
    <Suspense fallback={<h1 className="text-3xl font-bold">Player</h1>}>
      <Player params={params} />
    </Suspense>
  );
}

async function Player({ params }: Pick<PageProps<"/u/[handle]">, "params">) {
  const viewer = await requireMember();
  const { handle } = await params;
  if (!/^[a-z0-9-]{3,40}$/.test(handle)) notFound();
  if (handle === viewer.handle) redirect("/profile");
  const sql = getSql();
  if (!sql) notFound();
  const [profile, games] = await Promise.all([
    timed(() => loadProfile(sql, { handle })),
    timed(() => loadGames(sql)),
  ]);
  if (!profile) notFound();
  // Hidden fields are removed here, before anything is rendered.
  return (
    <ProfileView
      profile={visibleTo(viewer.id, profile)}
      games={games}
      isOwner={false}
    />
  );
}
