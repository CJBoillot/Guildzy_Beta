import Image from "next/image";

export function BetaBadge() {
  return (
    <span className="rounded-full border border-slate-400/50 bg-slate-900/50 px-2.5 py-0.5 text-xs font-semibold tracking-widest text-ink">
      BETA
    </span>
  );
}

/** Letters-only mark for the top bar, with the BETA tag beside it. */
export function Wordmark() {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Image
        src="/images/guildzy-wordmark.png"
        alt="Guildzy"
        width={712}
        height={96}
        priority
        className="h-7 w-auto drop-shadow-[0_0_10px_rgba(255,103,0,0.35)]"
      />
      <BetaBadge />
    </span>
  );
}

/** The shield, for sign-in and public pages. */
export function Shield() {
  return (
    <span className="flex flex-col items-center gap-3">
      <Image
        src="/images/guildzy-logo.webp"
        alt="Guildzy"
        width={640}
        height={438}
        priority
        className="h-auto w-48 max-w-full drop-shadow-[0_10px_30px_rgba(37,99,235,0.35)]"
      />
      <BetaBadge />
    </span>
  );
}
