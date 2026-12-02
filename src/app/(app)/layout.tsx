import { Wordmark } from "@/components/brand";
import { Nav } from "@/components/nav";

/**
 * Frame for signed-in pages: logo bar on top, bottom bar on phones, sidebar
 * on wider screens. Each page checks the session itself.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line px-4 py-3">
        <Wordmark />
      </header>
      <div className="flex min-w-0 flex-1 flex-col md:flex-row">
        <Nav />
        <main className="mx-auto w-full max-w-2xl min-w-0 flex-1 px-4 pt-6 pb-24 md:pb-10">
          {children}
        </main>
      </div>
    </div>
  );
}
