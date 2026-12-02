import type { Answers, GameDef, GameField } from "./types";

export function slugifyHandle(displayName: string): string {
  const slug = displayName
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return slug.length >= 3 ? slug : `player-${slug}`.replace(/-$/, "");
}

export function cleanDisplayName(raw: string): string | null {
  const name = raw.replace(/\s+/g, " ").trim();
  if (name.length < 3 || name.length > 24) return null;
  // Letters, digits, spaces and a few marks; no control or layout characters.
  if (!/^[\p{L}\p{N} _.'-]+$/u.test(name)) return null;
  return name;
}

export function cleanCharacterName(
  raw: string,
  required: boolean,
): string | null | undefined {
  const name = raw.replace(/\s+/g, " ").trim();
  if (name.length === 0) return required ? undefined : null;
  if (name.length < 2 || name.length > 24) return undefined;
  if (!/^[\p{L}'-]+$/u.test(name)) return undefined;
  return name;
}

/**
 * Check submitted answers against a game's own fields. Unknown keys are
 * dropped, values must be choices the game currently offers, and required
 * fields must be present. Returns null when the answers are not acceptable.
 */
export function validateAnswers(
  game: GameDef,
  scope: GameField["scope"],
  submitted: Record<string, string[]>,
): Answers | null {
  const out: Answers = {};
  for (const field of game.fields.filter((f) => f.scope === scope)) {
    const allowed = new Set(
      field.options.filter((o) => !o.hidden).map((o) => o.value),
    );
    const picked = [...new Set(submitted[field.key] ?? [])].filter(
      (v) => v !== "",
    );
    if (picked.some((v) => !allowed.has(v))) return null;
    if (field.kind === "single" && picked.length > 1) return null;
    if (picked.length === 0) {
      if (field.required) return null;
      continue;
    }
    out[field.key] = field.kind === "single" ? picked[0] : picked;
  }
  return out;
}

/** Keep only values that are on a fixed list. */
export function pick(
  list: readonly { value: string }[],
  submitted: string[],
): string[] {
  const allowed = new Set(list.map((o) => o.value));
  return [...new Set(submitted)].filter((v) => allowed.has(v));
}

export function pickOne(
  list: readonly { value: string }[],
  submitted: string | null,
): string | null {
  return submitted && list.some((o) => o.value === submitted)
    ? submitted
    : null;
}

export function cleanText(raw: string | null, max: number): string | null {
  const text = (raw ?? "").replace(/\r\n/g, "\n").trim();
  if (text.length === 0) return null;
  return text.slice(0, max);
}

export function cleanScale(raw: string | null): number | null {
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : null;
}
