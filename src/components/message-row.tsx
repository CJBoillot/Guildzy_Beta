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

  const has = reactions.length > 0;
  const picker = picking ? (
    <div
      role="group"
      aria-label="Choose a reaction"
      className="glass mt-1 flex max-w-full flex-wrap gap-0.5 rounded-full p-1"
    >
      {REACTIONS.map((e) => (
        <button
          key={e}
          type="button"
          disabled={busy}
          onClick={() => toggle(e)}
          aria-label={`React with ${NAMES[e]}`}
          className="flex h-11 w-11 items-center justify-center rounded-full text-xl transition-transform hover:scale-125 hover:bg-slate-400/15"
        >
          <span aria-hidden="true">{e}</span>
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
      <div
        className={`flex w-full items-end gap-1 ${mine ? "justify-end" : "justify-start"}`}
      >
        {mine && !has ? add : null}
        {children}
        {!mine && !has ? add : null}
        {after}
      </div>
      {has ? (
        // Small pills tucked under the bubble. Each button keeps a full-size
        // tap area; only the pill inside it is drawn small.
        <ul
          className={`-mt-2.5 -mb-1.5 flex flex-wrap ${mine ? "justify-end pr-1" : "pl-1"}`}
        >
          {reactions.map((r) => (
            <li key={r.emoji}>
              <button
                type="button"
                disabled={busy}
                onClick={() => toggle(r.emoji)}
                aria-pressed={r.mine}
                aria-label={`${NAMES[r.emoji] ?? "reaction"}, ${r.count}. ${r.mine ? "Tap to remove yours" : "Tap to add yours"}`}
                className="group flex min-h-11 items-center px-0.5"
              >
                <span
                  aria-hidden="true"
                  className={`flex h-7 items-center gap-1 rounded-full border px-2 text-[0.8rem] font-medium backdrop-blur transition-transform group-hover:scale-105 ${
                    r.mine
                      ? "border-orange-400/80 bg-[#2a1a12] text-orange-100 shadow-[0_0_10px_-2px_rgba(249,115,22,0.85)]"
                      : "border-slate-400/30 bg-[#16203a] text-slate-200"
                  }`}
                >
                  <span className="text-sm leading-none">{r.emoji}</span>
                  {r.count}
                </span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setPicking(!picking)}
              aria-expanded={picking}
              aria-label="Add a reaction"
              title="Add a reaction"
              className="group flex min-h-11 min-w-11 items-center justify-center"
            >
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-400/30 bg-[#16203a] text-base leading-none text-muted group-hover:text-ink"
              >
                +
              </span>
            </button>
          </li>
        </ul>
      ) : null}
      {picker}
    </div>
  );
}
