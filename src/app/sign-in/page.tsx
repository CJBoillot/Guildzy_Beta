import { Suspense } from "react";
import { redirect } from "next/navigation";
import { signInWithGoogle } from "@/app/auth/actions";
import { Shield } from "@/components/brand";
import { getViewer } from "@/lib/auth";

const MESSAGES: Record<string, string> = {
  "not-invited":
    "That Google account isn't on the invite list yet. Guildzy is invite-only during the beta.",
  failed: "Sign-in didn't complete. Please try again.",
  unavailable: "Sign-in isn't switched on yet. Check back soon.",
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main className="flex flex-1 items-center justify-center px-5 py-16">
      <section className="glass w-full max-w-md p-8 text-center">
        <Shield />
        <h1 className="mt-6 text-2xl font-bold">Sign in</h1>
        <p className="mt-3 text-muted">
          Invited players sign in with Google. No password needed.
        </p>
        <Suspense fallback={null}>
          <Notice searchParams={searchParams} />
        </Suspense>
        <form action={signInWithGoogle} className="mt-6">
          <button type="submit" className="btn-primary w-full">
            Continue with Google
          </button>
        </form>
      </section>
    </main>
  );
}

async function Notice({
  searchParams,
}: Pick<PageProps<"/sign-in">, "searchParams">) {
  if (await getViewer()) redirect("/discover");
  const { error } = await searchParams;
  const message = typeof error === "string" ? MESSAGES[error] : undefined;
  if (!message) return null;
  return (
    <p
      role="alert"
      className="mt-5 rounded-xl border border-white/10 bg-slate-950/50 p-3 text-sm"
    >
      {message}
    </p>
  );
}
