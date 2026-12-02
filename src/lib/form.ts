/** Small helpers for reading submitted forms on the server. */
export const str = (form: FormData, key: string): string | null => {
  const v = form.get(key);
  return typeof v === "string" ? v : null;
};

export const list = (form: FormData, key: string): string[] =>
  form.getAll(key).filter((v): v is string => typeof v === "string");

export const yesNo = (form: FormData, key: string): boolean | null => {
  const v = form.get(key);
  return v === "yes" ? true : v === "no" ? false : null;
};
