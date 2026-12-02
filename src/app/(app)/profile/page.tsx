import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { requireViewer } from "@/lib/auth";

export const metadata = { title: "Profile · Guildzy" };

const ROLE_LABEL = { player: null, admin: "Admin", super_admin: "Super Admin" };

export default function ProfilePage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Profile</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Account />
      </Suspense>
    </>
  );
}

async function Account() {
  const viewer = await requireViewer();
  const role = ROLE_LABEL[viewer.role];
  const name = viewer.email.split("@")[0];
  return (
    <section className="glass mt-6 p-6 md:p-8">
      <div className="flex flex-wrap items-center gap-5">
        <span
          aria-hidden="true"
          className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-slate-900 font-[family-name:var(--font-display)] text-3xl font-bold uppercase shadow-[0_0_0_2px_#3b82f6,0_0_28px_-2px_rgba(59,130,246,0.8)]"
        >
          {name.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold break-words">{name}</h2>
          <p className="mt-1 break-words text-muted">{viewer.email}</p>
          {role ? (
            <p className="mt-3">
              <span className="chip border-match/60 text-match">{role}</span>
            </p>
          ) : null}
        </div>
      </div>
      <p className="mt-6 text-muted">
        Your player profile will live here. Only you can see your email.
      </p>
      <form action={signOut} className="mt-6">
        <button type="submit" className="btn-secondary">
          Sign out
        </button>
      </form>
    </section>
  );
}
