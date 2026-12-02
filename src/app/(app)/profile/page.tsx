import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { signOut } from "@/app/auth/actions";
import { ProfileView } from "@/components/profile-view";
import { getSql } from "@/db/client";
import { requireMember } from "@/lib/auth";
import { loadGames, loadProfile } from "@/lib/profile/data";
import { timed } from "@/lib/query-stats";

export const metadata = { title: "Profile · Guildzy" };

const ROLE_LABEL = { player: null, admin: "Admin", super_admin: "Super Admin" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<h1 className="text-3xl font-bold">Profile</h1>}>
      <Mine />
    </Suspense>
  );
}

async function Mine() {
  const viewer = await requireMember();
  const sql = getSql();
  if (!sql) notFound();
  const [profile, games] = await Promise.all([
    timed(() => loadProfile(sql, { id: viewer.id })),
    timed(() => loadGames(sql)),
  ]);
  if (!profile) notFound();
  const role = ROLE_LABEL[viewer.role];

  return (
    <>
      <ProfileView profile={profile} games={games} isOwner />
      <section className="glass mt-5 p-6">
        <h2 className="text-xl font-bold">Account</h2>
        <p className="mt-2 break-words text-muted">
          Signed in as {viewer.email}. Only you can see your email.
        </p>
        {role ? (
          <p className="mt-3">
            <span className="chip border-match/60 text-match">{role}</span>
          </p>
        ) : null}
        {viewer.role !== "player" ? (
          <p className="mt-4">
            <Link href="/admin/reports" className="btn-secondary text-sm">
              Review reports
            </Link>
          </p>
        ) : null}
        <form action={signOut} className="mt-5">
          <button type="submit" className="btn-secondary">
            Sign out
          </button>
        </form>
      </section>
    </>
  );
}
