import type { ReactNode } from "react";

type Option = { value: string; label: string; hint?: string };

/** Radio buttons or checkboxes drawn as chips. Works without JavaScript. */
export function Chips({
  name,
  options,
  selected,
  multiple = false,
  required = false,
}: {
  name: string;
  options: readonly Option[];
  selected: readonly string[];
  multiple?: boolean;
  required?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.value} className="cursor-pointer">
          <input
            type={multiple ? "checkbox" : "radio"}
            name={name}
            value={o.value}
            defaultChecked={selected.includes(o.value)}
            required={required && !multiple}
            className="peer sr-only"
          />
          <span className="chip min-h-11 px-4 transition-colors peer-checked:border-blue-400/70 peer-checked:bg-blue-500/25 peer-checked:shadow-[0_0_16px_-4px_rgba(59,130,246,0.9)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue-400">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-5">
      <p className="font-medium">{label}</p>
      {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
      <div className="mt-2">{children}</div>
    </div>
  );
}

export const inputClass =
  "min-h-11 w-full min-w-0 rounded-xl border border-slate-400/25 bg-slate-950/50 px-3 py-2 text-ink placeholder:text-slate-500";

/**
 * Who can see one field: everyone, friends only, or only the player. The
 * form says which fields it owns, so saving one form leaves the others alone.
 */
export function HideToggle({
  field,
  label,
  hidden,
  friendsOnly,
}: {
  field: string;
  label: string;
  hidden: readonly string[];
  friendsOnly: readonly string[];
}) {
  const value = hidden.includes(field)
    ? "hidden"
    : friendsOnly.includes(field)
      ? "friends"
      : "shown";
  return (
    <label className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
      <input type="hidden" name="owns" value={field} />
      <span>Who can see my {label}</span>
      <select
        name={`vis_${field}`}
        defaultValue={value}
        className="min-h-11 rounded-xl border border-slate-400/25 bg-slate-950/50 px-3 text-ink"
      >
        <option value="shown">Everyone</option>
        <option value="friends">Friends only</option>
        <option value="hidden">Only me</option>
      </select>
    </label>
  );
}

export function Scale({
  name,
  left,
  right,
  value,
}: {
  name: string;
  left: string;
  right: string;
  value: number;
}) {
  return (
    <label className="mt-3 block">
      <span className="flex justify-between gap-3 text-sm">
        <span>{left}</span>
        <span>{right}</span>
      </span>
      <input
        type="range"
        name={name}
        min={0}
        max={100}
        step={5}
        defaultValue={value}
        aria-label={`${left} to ${right}`}
        className="mt-1 h-11 w-full accent-blue-500"
      />
    </label>
  );
}

export function SaveButton({ children = "Save" }: { children?: ReactNode }) {
  return (
    <button type="submit" className="btn-primary mt-6">
      {children}
    </button>
  );
}
