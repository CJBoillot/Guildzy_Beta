"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * A time shown in the reader's own time zone. The server cannot know the
 * zone, so it sends a neutral form and the browser swaps in the local one.
 */
export function LocalTime({
  iso,
  style = "time",
}: {
  iso: string;
  style?: "time" | "ago" | "clock";
}) {
  const local = useSyncExternalStore(
    noop,
    () => format(iso, style),
    () => null,
  );
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {local ?? iso.slice(0, 16).replace("T", " ") + " UTC"}
    </time>
  );
}

function format(iso: string, style: "time" | "ago" | "clock"): string {
  const then = new Date(iso);
  const now = new Date();
  if (style === "ago") {
    const mins = Math.round((now.getTime() - then.getTime()) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins} min ago`;
    if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
    return then.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  }
  // Just the time of day, for places where the date is already shown.
  if (style === "clock") {
    return then.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  }
  const sameDay = then.toDateString() === now.toDateString();
  return then.toLocaleString(undefined, {
    ...(sameDay ? {} : { month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  });
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function dayLabel(iso: string): string {
  const then = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const date = then.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
  if (dayKey(then) === dayKey(now)) return `Today, ${date}`;
  if (dayKey(then) === dayKey(yesterday)) return `Yesterday, ${date}`;
  return `${then.toLocaleDateString(undefined, { weekday: "short" })}, ${date}`;
}

/**
 * The date line between messages from different days. Days are counted in
 * the reader's own time zone, so the browser decides whether to show it.
 */
export function DayDivider({
  iso,
  previous,
}: {
  iso: string;
  previous: string | null;
}) {
  const label = useSyncExternalStore(
    noop,
    () =>
      previous && dayKey(new Date(previous)) === dayKey(new Date(iso))
        ? ""
        : dayLabel(iso),
    () => null,
  );
  if (!label) return null;
  return (
    <div
      role="separator"
      aria-label={label}
      className="my-2 flex items-center gap-3"
    >
      <span
        aria-hidden="true"
        className="h-px flex-1 bg-gradient-to-r from-transparent to-slate-400/30"
      />
      <span className="rounded-full border border-slate-400/25 bg-slate-900/70 px-3.5 py-1 text-xs font-medium text-slate-300">
        {label}
      </span>
      <span
        aria-hidden="true"
        className="h-px flex-1 bg-gradient-to-l from-transparent to-slate-400/30"
      />
    </div>
  );
}
