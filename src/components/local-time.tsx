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
  style?: "time" | "ago";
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

function format(iso: string, style: "time" | "ago"): string {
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
  const sameDay = then.toDateString() === now.toDateString();
  return then.toLocaleString(undefined, {
    ...(sameDay ? {} : { month: "short", day: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  });
}
