"use client";

import type { ReactNode } from "react";

// Form building blocks shared by the private profile form and the public "By Liora" form.

export function Section({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="card group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 text-lg font-bold">
        {title}
        <span aria-hidden="true" className="text-cream-muted transition group-open:rotate-180">⌄</span>
      </summary>
      <div className="flex flex-col gap-3 px-4 pb-4">{children}</div>
    </details>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm text-cream-muted">{label}</span>
      {children}
      {hint && <span className="text-sm text-cream-muted">{hint}</span>}
    </label>
  );
}

export function LevelSlider({
  id,
  label,
  labels,
  value,
  onChange,
}: {
  id: string;
  label: string;
  labels: Record<number, string>;
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const steps = Object.keys(labels).map(Number);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-cream-muted">{label}</span>
        <span className="text-right font-bold">{value ? labels[value] : "Not set"}</span>
      </div>
      <input
        id={id}
        type="range"
        min={steps[0]}
        max={steps[steps.length - 1]}
        step={1}
        value={value ?? Math.ceil(steps.length / 2)}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`liora-range ${value ? "" : "unset"}`}
        aria-label={label}
        aria-valuetext={value ? labels[value] : "Not set"}
      />
      {/* Labels sit exactly under each stop; the 17px matches half the 34px handle. */}
      <div className="relative h-14 text-xs leading-tight text-cream-muted" aria-hidden="true">
        {steps.map((n, i) => {
          const frac = i / (steps.length - 1);
          const edge = i === 0 ? "left-0 text-left" : i === steps.length - 1 ? "right-0 text-right" : "-translate-x-1/2 text-center";
          return (
            <span
              key={n}
              className={`absolute top-0 w-[24%] ${edge} ${value === n ? "font-bold text-cream" : ""}`}
              style={i === 0 || i === steps.length - 1 ? undefined : { left: `calc(17px + ${frac} * (100% - 34px))` }}
            >
              {labels[n]}
            </span>
          );
        })}
      </div>
      {value ? (
        <button type="button" className="self-start text-sm text-cream-muted underline underline-offset-4" onClick={() => onChange(null)}>
          Clear (not set)
        </button>
      ) : (
        <span className="text-sm text-cream-muted">Not set yet. Drag the handle to choose.</span>
      )}
    </div>
  );
}

export const AGE_FLOOR = 18;
export const AGE_CEIL = 60;

/** Two-handle age slider. Untouched = no age preference. */
export function AgeRange({
  min,
  max,
  onChange,
}: {
  min: number | null;
  max: number | null;
  onChange: (lo: number | null, hi: number | null) => void;
}) {
  const set = min != null || max != null;
  const lo = min ?? AGE_FLOOR;
  const hi = max ?? AGE_CEIL;
  const pct = (v: number) => ((v - AGE_FLOOR) / (AGE_CEIL - AGE_FLOOR)) * 100;
  const shown = set ? `${lo} – ${hi}${hi >= AGE_CEIL ? "+" : ""}` : "No preference";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-cream-muted">Age range</span>
        <span className="font-bold tabular-nums">{shown}</span>
      </div>
      <div className={`dual-range ${set ? "" : "unset"}`}>
        <div className="dual-range-track" />
        <div className="dual-range-fill" style={{ left: `calc(17px + ${pct(lo) / 100} * (100% - 34px))`, right: `calc(17px + ${1 - pct(hi) / 100} * (100% - 34px))` }} />
        <input
          id="pref_age_min"
          type="range"
          min={AGE_FLOOR}
          max={AGE_CEIL}
          step={1}
          value={lo}
          aria-label="Youngest age"
          aria-valuetext={`${lo}`}
          onChange={(e) => onChange(Math.min(Number(e.target.value), hi), max ?? hi)}
          style={{ zIndex: lo > AGE_CEIL - 5 ? 4 : 3 }}
        />
        <input
          id="pref_age_max"
          type="range"
          min={AGE_FLOOR}
          max={AGE_CEIL}
          step={1}
          value={hi}
          aria-label="Oldest age"
          aria-valuetext={`${hi}`}
          onChange={(e) => onChange(min ?? lo, Math.max(Number(e.target.value), lo))}
        />
      </div>
      <div className="flex justify-between text-xs text-cream-muted">
        <span>{AGE_FLOOR}</span>
        <span>30</span>
        <span>40</span>
        <span>50</span>
        <span>{AGE_CEIL}+</span>
      </div>
      {set ? (
        <button type="button" className="self-start text-sm text-cream-muted underline underline-offset-4" onClick={() => onChange(null, null)}>
          Clear (no preference)
        </button>
      ) : (
        <span className="text-sm text-cream-muted">Drag either handle to set a range.</span>
      )}
    </div>
  );
}

export function ChipPicker<T extends string | number>({
  legend,
  hint,
  options,
  value,
  onChange,
}: {
  legend: string;
  hint?: string;
  options: { value: T; label: string }[];
  value: T[] | null;
  onChange: (v: T[] | null) => void;
}) {
  const chosen = value ?? [];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm text-cream-muted">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = chosen.includes(o.value);
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={on}
              onClick={() => {
                const next = on ? chosen.filter((x) => x !== o.value) : [...chosen, o.value];
                const ordered = options.map((x) => x.value).filter((v) => next.includes(v));
                onChange(ordered.length ? ordered : null);
              }}
              className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${on ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
            >
              {on ? "✓ " : ""}
              {o.label}
            </button>
          );
        })}
      </div>
      <span className="text-sm text-cream-muted">{hint ?? (chosen.length ? "" : "Nothing ticked = no preference.")}</span>
    </fieldset>
  );
}
