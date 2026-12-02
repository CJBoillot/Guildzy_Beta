"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * A page is listed here only once it works. Matches and Inbox join when
 * their phases ship.
 */
const ITEMS = [
  {
    href: "/discover",
    label: "Discover",
    icon: "M11 4a7 7 0 1 0 4.2 12.6l4.1 4.1 1.4-1.4-4.1-4.1A7 7 0 0 0 11 4Zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z",
  },
  {
    href: "/profile",
    label: "Profile",
    icon: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 10c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5Z",
  },
] as const;

export function Nav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-3 z-10 mb-[env(safe-area-inset-bottom)] md:static md:inset-auto md:mb-0 md:w-56 md:shrink-0 md:p-3"
    >
      <ul className="glass flex p-1 md:flex-col md:gap-1 md:border-0 md:bg-none md:p-0 md:shadow-none md:backdrop-filter-none">
        {ITEMS.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="min-w-0 flex-1 md:flex-none">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-xs font-medium transition-colors md:min-h-12 md:flex-row md:justify-start md:gap-3 md:px-4 md:text-base ${
                  active
                    ? "border border-blue-400/60 bg-gradient-to-b from-blue-500/35 to-blue-700/25 text-ink shadow-[0_0_22px_-4px_rgba(59,130,246,0.85),inset_0_1px_0_rgba(255,255,255,0.18)]"
                    : "border border-transparent text-muted hover:text-ink"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className={`h-6 w-6 shrink-0 fill-current ${active ? "text-blue-300" : ""}`}
                >
                  <path d={item.icon} />
                </svg>
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
