"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The one pop-up used across Guildzy: a glass card over a dimmed page, in
 * the site's own style. It keeps focus inside, closes on Escape or a tap
 * outside, and never grows past the screen.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        // A tap on the dimmed area, not on the card.
        if (e.target === ref.current) onClose();
      }}
      className="glass m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md overflow-y-auto p-0 text-ink backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm"
    >
      {open ? (
        <div className="p-6">
          <h2 className="text-xl font-bold break-words">{title}</h2>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
