/**
 * The free avatars anyone can pick, cut from Cody's sheet of 25. Each has a
 * 192 px file in /public/avatars.
 */
export const PRESET_AVATARS = [
  { key: "knight", label: "Knight" },
  { key: "chieftain", label: "Dwarf chieftain" },
  { key: "frost-mage", label: "Frost mage" },
  { key: "priest", label: "Priest" },
  { key: "ranger", label: "Ranger" },
  { key: "paladin", label: "Elf paladin" },
  { key: "dark-elf", label: "Dark elf" },
  { key: "archer", label: "Elf archer" },
  { key: "sorcerer", label: "Elf sorcerer" },
  { key: "elder", label: "Elf elder" },
  { key: "dwarf", label: "Dwarf warrior" },
  { key: "shieldmaiden", label: "Dwarf shieldmaiden" },
  { key: "shaman", label: "Orc shaman" },
  { key: "orc", label: "Orc warrior" },
  { key: "tinkerer", label: "Goblin tinkerer" },
  { key: "sentinel", label: "Sentinel" },
  { key: "automaton", label: "Brass automaton" },
  { key: "android", label: "Android" },
  { key: "rogue", label: "Rogue" },
  { key: "lich", label: "Lich" },
  { key: "cat", label: "Cat ranger" },
  { key: "wolf", label: "Wolf warrior" },
  { key: "dragonkin", label: "Dragonkin" },
  { key: "dryad", label: "Dryad" },
  { key: "cavalier", label: "Cavalier" },
] as const;

export const isPreset = (key: string) =>
  PRESET_AVATARS.some((a) => a.key === key);

/** Uploaded pictures are cropped in the browser to this square, in pixels. */
export const PICTURE_SIZE = 256;
/** The cropped picture must be smaller than this. */
export const PICTURE_MAX_BYTES = 120_000;
/** The file a player picks to crop from must be smaller than this. */
export const SOURCE_MAX_BYTES = 15_000_000;

/**
 * Where a player's picture is served from. The stored value is either
 * "preset:<key>" or "custom:<version>"; the version changes with every
 * upload so browsers can keep each picture forever.
 */
export function avatarUrl(
  playerId: string,
  avatar: string | null,
): string | null {
  if (!avatar) return null;
  const [kind, value] = avatar.split(":");
  if (kind === "preset" && isPreset(value)) return `/avatars/${value}.webp`;
  if (kind === "custom" && /^\d+$/.test(value))
    return `/avatar/${playerId}/${value}`;
  return null;
}

/** Checks the first bytes really are a WebP or JPEG image. */
export function pictureType(
  bytes: Uint8Array,
): "image/webp" | "image/jpeg" | null {
  if (bytes.length < 16) return null;
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...bytes.subarray(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "image/jpeg";
  return null;
}
