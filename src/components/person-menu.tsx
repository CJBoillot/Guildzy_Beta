"use client";

import { useEffect, useRef, useState } from "react";
import { block, removeFriend, report } from "@/app/(app)/social/actions";
import { inputClass } from "@/components/form";
import { Modal } from "@/components/modal";

const REASONS = [
  { value: "harassment", label: "Harassment or abuse" },
  { value: "spam", label: "Spam or advertising" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "impersonation", label: "Pretending to be someone else" },
  { value: "other", label: "Something else" },
];

type Open = null | "menu" | "remove" | "block" | "report";

/**
 * The "more" menu for another player: remove as a friend, block, or report.
 * Each choice opens a pop-up that explains what will happen before anything
 * is done.
 */
export function PersonMenu({
  id,
  name,
  isFriend,
  back,
  inline = false,
}: {
  id: string;
  name: string;
  isFriend: boolean;
  /** Where to return after a report. */
  back: string;
  /** Show the choices as a row of links instead of behind the three dots. */
  inline?: boolean;
}) {
  const [open, setOpen] = useState<Open>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const close = () => setOpen(null);

  // The small menu closes on a tap elsewhere or Escape.
  useEffect(() => {
    if (open !== "menu") return;
    const away = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const item = inline
    ? "flex min-h-11 items-center text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
    : "flex min-h-11 w-full items-center rounded-xl px-3 text-left hover:bg-slate-400/10";
  const role = inline ? undefined : "menuitem";
  const choices = (
    <>
      {isFriend ? (
        <button
          type="button"
          role={role}
          className={item}
          onClick={() => setOpen("remove")}
        >
          Remove friend
        </button>
      ) : null}
      <button
        type="button"
        role={role}
        className={item}
        onClick={() => setOpen("block")}
      >
        Block
      </button>
      <button
        type="button"
        role={role}
        className={item}
        onClick={() => setOpen("report")}
      >
        Report
      </button>
    </>
  );

  return (
    <div ref={wrap} className="relative">
      {inline ? (
        <div className="flex flex-wrap gap-x-5">{choices}</div>
      ) : (
        <>
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open === "menu"}
            onClick={() => setOpen(open === "menu" ? null : "menu")}
            className="btn-secondary min-w-11 px-3"
          >
            <span className="sr-only">More options</span>
            <span aria-hidden="true">⋯</span>
          </button>
          {open === "menu" ? (
            <div
              role="menu"
              aria-label={`Options for ${name}`}
              className="glass absolute right-0 z-20 mt-2 w-56 max-w-[calc(100vw-2rem)] p-2"
            >
              {choices}
            </div>
          ) : null}
        </>
      )}

      <Modal
        open={open === "remove"}
        onClose={close}
        title={`Remove ${name} as a friend?`}
      >
        <p className="mt-2 text-muted">
          Your chat with them is deleted for both of you. You can send a new
          friend request later.
        </p>
        <form action={removeFriend} className="mt-5 flex flex-wrap gap-2">
          <input type="hidden" name="other_id" value={id} />
          <button type="submit" className="btn-primary flex-1">
            Remove friend
          </button>
          <button type="button" onClick={close} className="btn-secondary">
            Cancel
          </button>
        </form>
      </Modal>

      <Modal open={open === "block"} onClose={close} title={`Block ${name}?`}>
        <p className="mt-2 text-muted">
          {isFriend
            ? "Blocking ends the friendship, deletes your chat, and hides you from each other everywhere on Guildzy."
            : "Blocking hides you from each other everywhere on Guildzy, and they can't send you a friend request."}{" "}
          They aren&apos;t told. You can unblock them from Inbox, Friends.
        </p>
        <form action={block} className="mt-5 flex flex-wrap gap-2">
          <input type="hidden" name="other_id" value={id} />
          <button type="submit" className="btn-primary flex-1">
            Block
          </button>
          <button type="button" onClick={close} className="btn-secondary">
            Cancel
          </button>
        </form>
      </Modal>

      <ReportModal
        open={open === "report"}
        onClose={close}
        id={id}
        name={name}
        back={back}
      />
    </div>
  );
}

function ReportModal({
  open,
  onClose,
  id,
  name,
  back,
  messageId,
}: {
  open: boolean;
  onClose: () => void;
  id: string;
  name: string;
  back: string;
  messageId?: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={messageId ? "Report this message?" : `Report ${name}`}
    >
      <p className="mt-2 text-muted">
        Reports go to the Guildzy team. {name} isn&apos;t told who reported
        them.
      </p>
      <form action={report} className="mt-4">
        <input type="hidden" name="other_id" value={id} />
        <input type="hidden" name="back" value={back} />
        {messageId ? (
          <input type="hidden" name="message_id" value={messageId} />
        ) : null}
        <label className="block">
          <span className="font-medium">What&apos;s wrong?</span>
          <select name="reason" required className={`${inputClass} mt-2`}>
            {REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-4 block">
          <span className="font-medium">
            Anything we should know (optional)
          </span>
          <textarea
            name="details"
            rows={3}
            maxLength={500}
            className={`${inputClass} mt-2`}
          />
        </label>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="submit" className="btn-primary flex-1">
            Send report
          </button>
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** The small flag beside a friend's message. */
export function ReportMessage({
  id,
  name,
  back,
  messageId,
}: {
  id: string;
  name: string;
  back: string;
  messageId: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Report this message"
        title="Report this message"
        className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted hover:text-ink"
      >
        <span aria-hidden="true">⚑</span>
      </button>
      <ReportModal
        open={open}
        onClose={() => setOpen(false)}
        id={id}
        name={name}
        back={back}
        messageId={messageId}
      />
    </>
  );
}
