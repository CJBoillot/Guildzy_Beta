/** Whole years between a date of birth (YYYY-MM-DD) and a day, in UTC. */
export function ageOn(dateOfBirth: string, on: Date = new Date()): number {
  const [y, m, d] = dateOfBirth.split("-").map(Number);
  let age = on.getUTCFullYear() - y;
  const beforeBirthday =
    on.getUTCMonth() + 1 < m ||
    (on.getUTCMonth() + 1 === m && on.getUTCDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

/** A real calendar date, not in the future, and not absurdly old. */
export function isValidBirthDate(
  value: string,
  on: Date = new Date(),
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() !== m - 1 ||
    parsed.getUTCDate() !== d
  ) {
    return false;
  }
  const age = ageOn(value, on);
  return parsed.getTime() <= on.getTime() && age <= 120;
}

/** Exact age is never shown; only one of these ranges. */
export function ageBracket(age: number): string {
  if (age < 25) return "18 to 24";
  if (age < 35) return "25 to 34";
  if (age < 45) return "35 to 44";
  if (age < 55) return "45 to 54";
  return "55 and over";
}
