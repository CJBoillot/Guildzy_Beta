import Image from "next/image";

export function BetaBadge() {
  return (
    <span className="rounded-full border border-accent px-2 py-0.5 text-xs font-semibold tracking-widest text-accent">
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
        className="h-6 w-auto"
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
        className="h-auto w-44 max-w-full"
      />
      <BetaBadge />
    </span>
  );
}
