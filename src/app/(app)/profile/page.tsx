import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { requireViewer } from "@/lib/auth";

export const metadata = { title: "Profile · Guildzy" };

const ROLE_LABEL = { player: null, admin: "Admin", super_admin: "Super Admin" };

export default function ProfilePage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Profile</h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Account />
      </Suspense>
    </>
  );
}

async function Account() {
  const viewer = await requireViewer();
  const role = ROLE_LABEL[viewer.role];
  return (
    <section className="mt-6 rounded-2xl border border-line bg-card p-6">
      <h2 className="text-lg font-semibold">Account</h2>
      <p className="mt-2 break-words text-muted">Signed in as {viewer.email}</p>
      {role ? (
        <p className="mt-3">
          <span className="rounded-full border border-match px-3 py-1 text-sm font-semibold text-match">
            {role}
          </span>
        </p>
      ) : null}
      <p className="mt-4 text-muted">
        Your player profile will live here. Only you can see your email.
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
