"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Holds the filter form. On phones it is closed behind a "Filters" button and
 * applied with one tap. On wide screens it is always open and applies as
 * soon as a choice changes.
 */
export function FilterShell({
  activeCount,
  startOpen,
  children,
}: {
  activeCount: number;
  startOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onChange = (e: Event) => {
      if (!wide.matches) return;
      const target = e.target as HTMLInputElement;
      // Typing waits for Enter; ticks and picks apply straight away.
      if (target.type === "text" || target.type === "search") return;
      clearTimeout(timer);
      timer = setTimeout(() => target.form?.requestSubmit(), 150);
    };
    el.addEventListener("change", onChange);
    return () => {
      el.removeEventListener("change", onChange);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div ref={box} className="min-w-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="discover-filters"
        className="btn-secondary w-full gap-2 lg:hidden"
      >
        <span>{open ? "Hide filters" : "Filters"}</span>
        {activeCount > 0 ? (
          <span className="rounded-full bg-blue-500/40 px-2 py-0.5 text-xs">
            {activeCount}
          </span>
        ) : null}
      </button>
      <div
        id="discover-filters"
        className={`${open ? "block" : "hidden"} mt-3 lg:mt-0 lg:block`}
      >
        {children}
      </div>
    </div>
  );
}
