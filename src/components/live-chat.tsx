"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Channel = {
  send: (m: { type: "broadcast"; event: string; payload: object }) => unknown;
};

/**
 * The live parts of a chat: instant delivery, "Seen", and the typing line.
 *
 * It talks to Supabase Realtime straight from the browser. The channel only
 * ever carries "something changed" and "typing"; message text is always read
 * from the server. If the live connection is not available, the chat checks
 * for new messages every few seconds instead.
 */
export function LiveChat({
  topic,
  url,
  apiKey,
  friendName,
  refreshOnOpen,
  lastMineId,
  lastTheirsId,
}: {
  topic: string;
  url: string | null;
  apiKey: string | null;
  friendName: string;
  /** The nav badge was counted before this chat was marked read. */
  refreshOnOpen: boolean;
  lastMineId: string | null;
  lastTheirsId: string | null;
}) {
  const router = useRouter();
  const channel = useRef<Channel | null>(null);
  const live = useRef(false);
  const [typing, setTyping] = useState(false);
  const firstMine = useRef(lastMineId);

  // Opening the chat read its messages; redraw once so the badge agrees.
  const refreshed = useRef(false);
  useEffect(() => {
    if (refreshOnOpen && !refreshed.current) {
      refreshed.current = true;
      router.refresh();
    }
  }, [refreshOnOpen, router]);

  useEffect(() => {
    let stopped = false;
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
    let cleanup = () => {};

    if (url && apiKey) {
      import("@supabase/supabase-js").then(({ createClient }) => {
        if (stopped) return;
        const client = createClient(url, apiKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const ch = client.channel(`chat:${topic}`, {
          config: { broadcast: { self: false } },
        });
        ch.on("broadcast", { event: "changed" }, () => {
          clearTimeout(typingTimer);
          setTyping(false);
          router.refresh();
        })
          .on("broadcast", { event: "typing" }, () => {
            setTyping(true);
            clearTimeout(typingTimer);
            typingTimer = setTimeout(() => setTyping(false), 4000);
          })
          .subscribe((status) => {
            live.current = status === "SUBSCRIBED";
            if (live.current) {
              channel.current = ch as unknown as Channel;
              // Tell the other side this chat has now been read.
              ch.send({ type: "broadcast", event: "changed", payload: {} });
            }
          });
        cleanup = () => {
          client.removeChannel(ch);
        };
      });
    }

    // Safety net: without a live connection, look for news now and then.
    const poll = setInterval(() => {
      if (!live.current && document.visibilityState === "visible")
        router.refresh();
    }, 8000);

    // Let the other person know when this one is typing, at most every 3 s.
    let lastTyping = 0;
    const onInput = (e: Event) => {
      if (!(e.target instanceof HTMLTextAreaElement)) return;
      const now = Date.now();
      if (now - lastTyping < 3000) return;
      lastTyping = now;
      channel.current?.send({
        type: "broadcast",
        event: "typing",
        payload: {},
      });
    };
    // Enter sends; Shift+Enter makes a new line.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
      if (!(e.target instanceof HTMLTextAreaElement)) return;
      if (!window.matchMedia("(min-width: 768px)").matches) return;
      e.preventDefault();
      e.target.form?.requestSubmit();
    };
    // Other parts of the chat (reactions) ask for the friend to be told.
    const onLocalChange = () =>
      channel.current?.send({
        type: "broadcast",
        event: "changed",
        payload: {},
      });
    document.addEventListener("guildzy:changed", onLocalChange);
    document.addEventListener("input", onInput);
    document.addEventListener("keydown", onKey);

    return () => {
      stopped = true;
      clearInterval(poll);
      clearTimeout(typingTimer);
      document.removeEventListener("guildzy:changed", onLocalChange);
      document.removeEventListener("input", onInput);
      document.removeEventListener("keydown", onKey);
      cleanup();
    };
  }, [topic, url, apiKey, router]);

  // After sending, nudge the other side to fetch the new message.
  useEffect(() => {
    if (lastMineId && lastMineId !== firstMine.current) {
      channel.current?.send({
        type: "broadcast",
        event: "changed",
        payload: {},
      });
    }
    firstMine.current = lastMineId;
  }, [lastMineId]);

  // A message from them has just been shown here, so it is now read:
  // tell their side, which is what turns on "Seen".
  const firstTheirs = useRef(lastTheirsId);
  useEffect(() => {
    if (lastTheirsId && lastTheirsId !== firstTheirs.current) {
      channel.current?.send({
        type: "broadcast",
        event: "changed",
        payload: {},
      });
    }
    firstTheirs.current = lastTheirsId;
  }, [lastTheirsId]);

  // New messages, from either side: keep the newest in view.
  useEffect(() => {
    document.getElementById("chat-end")?.scrollIntoView({ block: "end" });
  }, [lastMineId, lastTheirsId]);

  const showTyping = typing;
  return (
    <p aria-live="polite" className="min-h-6 text-sm text-muted">
      {showTyping ? `${friendName} is typing…` : ""}
    </p>
  );
}
