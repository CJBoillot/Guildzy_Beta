import { Suspense } from "react";
import { Wordmark } from "@/components/brand";
import { Nav } from "@/components/nav";
import { getViewer } from "@/lib/auth";

/**
 * Frame for signed-in pages: logo bar on top, bottom bar on phones, sidebar
 * on wider screens. Each page checks the session itself.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-white/5 bg-slate-950/30 px-4 py-3 backdrop-blur md:px-6 md:py-4">
        <Wordmark />
      </header>
      <div className="flex min-w-0 flex-1 flex-col md:flex-row">
        {/* The active item depends on the address, which is only known per request. */}
        <Suspense fallback={null}>
          <NavWithCount />
        </Suspense>
        <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 pt-6 pb-28 md:px-8 md:pb-10">
          {children}
        </main>
      </div>
    </div>
  );
}

/** The nav with the unread badge. Uses the viewer lookup the page already made. */
async function NavWithCount() {
  const viewer = await getViewer();
  return <Nav inboxCount={viewer?.inboxCount ?? 0} />;
}
