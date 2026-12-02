import { avatarUrl } from "@/lib/avatars";

const SIZES = {
  sm: "h-11 w-11 text-lg shadow-[0_0_0_2px_#3b82f6,0_0_14px_-2px_rgba(59,130,246,0.7)]",
  md: "h-12 w-12 text-xl shadow-[0_0_0_2px_#3b82f6,0_0_16px_-2px_rgba(59,130,246,0.7)]",
  lg: "h-14 w-14 text-2xl shadow-[0_0_0_2px_#3b82f6,0_0_20px_-2px_rgba(59,130,246,0.8)]",
  xl: "h-24 w-24 text-4xl shadow-[0_0_0_3px_#3b82f6,0_0_32px_-2px_rgba(59,130,246,0.85)]",
} as const;

/**
 * A player's picture in a glowing ring: their upload, a free avatar, or the
 * first letter of their name when they have not chosen one.
 */
export function Avatar({
  id,
  name,
  avatar,
  size = "md",
  online,
}: {
  id: string;
  name: string;
  avatar: string | null;
  size?: keyof typeof SIZES;
  online?: boolean;
}) {
  const src = avatarUrl(id, avatar);
  return (
    <span className="relative shrink-0">
      <span
        aria-hidden="true"
        className={`flex items-center justify-center overflow-hidden rounded-full bg-slate-900 font-[family-name:var(--font-display)] font-bold uppercase ${SIZES[size]}`}
      >
        {src ? (
          // Small, already-sized pictures: the image optimiser would add cost for nothing.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            width={96}
            height={96}
            className="h-full w-full object-cover"
          />
        ) : (
          name.charAt(0)
        )}
      </span>
      {online ? (
        <span
          role="img"
          aria-label="Online"
          className="absolute right-0 bottom-0 h-3.5 w-3.5 rounded-full border-2 border-slate-900 bg-green-400"
        />
      ) : null}
    </span>
  );
}
