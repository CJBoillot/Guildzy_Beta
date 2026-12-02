"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { react } from "@/app/(app)/social/actions";

const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"];
const NAMES: Record<string, string> = {
  "👍": "thumbs up",
  "❤️": "heart",
  "😂": "laughing",
  "😮": "surprised",
  "😢": "sad",
  "🔥": "fire",
};

type Reaction = { emoji: string; count: number; mine: boolean };

/**
 * One message in a chat with its reactions. The small face button beside
 * the bubble opens a row of emoji; tapping one adds it, tapping your own
 * reaction takes it off again.
 */
export function MessageRow({
  messageId,
  mine,
  reactions,
  after,
  children,
}: {
  messageId: string;
  mine: boolean;
  reactions: Reaction[];
  /** Extra controls after the bubble, such as the report flag. */
  after?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [busy, start] = useTransition();

  function toggle(emoji: string) {
    setPicking(false);
    start(async () => {
      await react(messageId, emoji);
      router.refresh();
      // Let the live connection tell the friend's screen to update.
      document.dispatchEvent(new Event("guildzy:changed"));
    });
  }

  const add = (
    <button
      type="button"
      onClick={() => setPicking(!picking)}
      aria-expanded={picking}
      aria-label="Add a reaction"
      title="Add a reaction"
      className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-ink"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-5 w-5 fill-none stroke-current"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2" />
        <path d="M9 9.5v.5M15 9.5v.5" />
      </svg>
    </button>
  );

  return (
    <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
      <div
        className={`flex w-full items-end gap-1 ${mine ? "justify-end" : "justify-start"}`}
      >
        {mine ? add : null}
        {children}
        {mine ? null : add}
        {after}
      </div>
      {picking ? (
        <div
          role="group"
          aria-label="Choose a reaction"
          className="glass mt-1 flex max-w-full flex-wrap gap-1 p-1"
        >
          {REACTIONS.map((e) => (
            <button
              key={e}
              type="button"
              disabled={busy}
              onClick={() => toggle(e)}
              aria-label={`React with ${NAMES[e]}`}
              className="flex h-11 w-11 items-center justify-center rounded-full text-xl hover:bg-slate-400/15"
            >
              <span aria-hidden="true">{e}</span>
            </button>
          ))}
        </div>
      ) : null}
      {reactions.length > 0 ? (
        <ul className="mt-1 flex flex-wrap gap-1.5">
          {reactions.map((r) => (
            <li key={r.emoji}>
              <button
                type="button"
                disabled={busy}
                onClick={() => toggle(r.emoji)}
                aria-pressed={r.mine}
                aria-label={`${NAMES[r.emoji] ?? "reaction"}, ${r.count}. ${r.mine ? "Tap to remove yours" : "Tap to add yours"}`}
                className={`flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm ${
                  r.mine
                    ? "border-orange-400/70 bg-orange-500/15 shadow-[0_0_12px_-3px_rgba(249,115,22,0.8)]"
                    : "border-slate-400/25 bg-slate-950/40"
                }`}
              >
                <span aria-hidden="true" className="text-base">
                  {r.emoji}
                </span>
                <span aria-hidden="true">{r.count}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
