"use client";

import type { ReactNode } from "react";
import { COMMON_LANGUAGES, HAIR, ageGapText, LANGUAGE_LEVELS, RELOCATE_LABELS, type Language } from "@/lib/people";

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

/**
 * Two-handle slider. A handle pushed to either end means "no limit on that side" (null).
 * Untouched (both null) = no preference.
 */
export function DualRange({
  id,
  label,
  floor,
  ceil,
  lo: loValue,
  hi: hiValue,
  onChange,
  text,
  ticks,
  minLabel = "Lowest",
  maxLabel = "Highest",
  hint = "Drag either handle to set a range.",
  clearLabel = "Clear (no preference)",
}: {
  id: string;
  label: string;
  floor: number;
  ceil: number;
  lo: number | null;
  hi: number | null;
  onChange: (lo: number | null, hi: number | null) => void;
  text: (lo: number | null, hi: number | null) => string;
  ticks: string[];
  minLabel?: string;
  maxLabel?: string;
  hint?: string;
  clearLabel?: string;
}) {
  const set = loValue != null || hiValue != null;
  const lo = loValue ?? floor;
  const hi = hiValue ?? ceil;
  const frac = (v: number) => (v - floor) / (ceil - floor);
  const emit = (l: number, h: number) => onChange(l <= floor ? null : l, h >= ceil ? null : h);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-cream-muted">{label}</span>
        <span className="text-right font-bold tabular-nums">{text(loValue, hiValue)}</span>
      </div>
      <div className={`dual-range ${set ? "" : "unset"}`}>
        <div className="dual-range-track" />
        <div className="dual-range-fill" style={{ left: `calc(17px + ${frac(lo)} * (100% - 34px))`, right: `calc(17px + ${1 - frac(hi)} * (100% - 34px))` }} />
        <input
          id={`${id}_min`}
          type="range"
          min={floor}
          max={ceil}
          step={1}
          value={lo}
          aria-label={minLabel}
          onChange={(e) => emit(Math.min(Number(e.target.value), hi), hi)}
          style={{ zIndex: frac(lo) > 0.85 ? 4 : 3 }}
        />
        <input
          id={`${id}_max`}
          type="range"
          min={floor}
          max={ceil}
          step={1}
          value={hi}
          aria-label={maxLabel}
          onChange={(e) => emit(lo, Math.max(Number(e.target.value), lo))}
        />
      </div>
      <div className="flex justify-between text-xs text-cream-muted">
        {ticks.map((t, i) => (
          <span key={i}>{t}</span>
        ))}
      </div>
      {set ? (
        <button type="button" className="self-start text-sm text-cream-muted underline underline-offset-4" onClick={() => onChange(null, null)}>
          {clearLabel}
        </button>
      ) : (
        <span className="text-sm text-cream-muted">{hint}</span>
      )}
    </div>
  );
}

/** Two-handle age slider (fixed ages). Used by the People filters. */
export function AgeRange({
  min,
  max,
  onChange,
  label = "Age range",
  clearLabel,
}: {
  min: number | null;
  max: number | null;
  onChange: (lo: number | null, hi: number | null) => void;
  label?: string;
  clearLabel?: string;
}) {
  return (
    <DualRange
      id="age"
      label={label}
      floor={AGE_FLOOR}
      ceil={AGE_CEIL}
      lo={min}
      hi={max}
      onChange={onChange}
      text={(l, h) => (l == null && h == null ? "Any" : `${l ?? AGE_FLOOR} – ${h ?? `${AGE_CEIL}+`}`)}
      ticks={[String(AGE_FLOOR), "30", "40", "50", `${AGE_CEIL}+`]}
      minLabel="Youngest age"
      maxLabel="Oldest age"
      clearLabel={clearLabel}
    />
  );
}

export const GAP_MAX = 15;

/**
 * Age gap from the person's own age: how much younger and how much older they'd go.
 * Stays right as the years pass, unlike a fixed "25 to 30".
 */
export function AgeGap({
  younger,
  older,
  ownAge,
  onChange,
  you = false,
}: {
  younger: number | null;
  older: number | null;
  ownAge: number | null;
  you?: boolean;
  onChange: (younger: number | null, older: number | null) => void;
}) {
  const range =
    ownAge != null && (younger != null || older != null)
      ? `Today that's ${younger == null ? "any age" : Math.max(AGE_FLOOR, ownAge - younger)} to ${older == null ? "any age" : ownAge + older}.`
      : null;
  return (
    <div className="flex flex-col gap-1">
      <DualRange
        id="pref_age"
        label={you ? "How much younger or older than you" : "Age gap from their own age"}
        floor={-GAP_MAX}
        ceil={GAP_MAX}
        lo={younger == null ? null : -younger}
        hi={older}
        onChange={(l, h) => onChange(l == null ? null : -l, h)}
        text={(l, h) => ageGapText(l == null ? null : -l, h)}
        ticks={[`${GAP_MAX}+ younger`, "Same age", `${GAP_MAX}+ older`]}
        minLabel="Most years younger"
        maxLabel="Most years older"
        hint="Left handle: youngest they'd go. Right handle: oldest. Both can sit on the older side."
      />
      {range && <span className="text-sm text-blush">{range}</span>}
      {ownAge == null && (younger != null || older != null) && (
        <span className="text-sm text-cream-muted">{you ? "Add your date of birth above so Liora can use this." : "Add their own age above so this can be used for matching."}</span>
      )}
    </div>
  );
}

/** 1–10 slider. Untouched = not set. */
export function ScaleSlider({
  id,
  label,
  value,
  onChange,
  low,
  high,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  low: string;
  high: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-cream-muted">{label}</span>
        <span className="font-bold tabular-nums">{value ? `${value} / 10` : "Not set"}</span>
      </div>
      <input
        id={id}
        type="range"
        min={1}
        max={10}
        step={1}
        value={value ?? 5}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`liora-range ${value ? "" : "unset"}`}
        aria-label={label}
        aria-valuetext={value ? `${value} out of 10` : "Not set"}
      />
      <div className="flex justify-between text-xs text-cream-muted" aria-hidden="true">
        <span>1 · {low}</span>
        <span>{high} · 10</span>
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

/** Three short answers, e.g. top 3 traits. */
export function TopThree({
  id,
  legend,
  hint,
  value,
  onChange,
  placeholders = ["e.g. Kind", "e.g. Funny", "e.g. Family-minded"],
}: {
  id: string;
  legend: string;
  hint?: string;
  value: string[] | null;
  onChange: (v: string[] | null) => void;
  placeholders?: string[];
}) {
  const v = [0, 1, 2].map((i) => value?.[i] ?? "");
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm text-cream-muted">{legend}</legend>
      {v.map((x, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="w-4 shrink-0 text-right font-display text-xl italic text-blush" aria-hidden="true">
            {i + 1}
          </span>
          <input
            id={`${id}_${i + 1}`}
            className="field min-w-0 flex-1"
            maxLength={60}
            autoCapitalize="sentences"
            placeholder={placeholders[i]}
            aria-label={`${legend} ${i + 1}`}
            value={x}
            onChange={(e) => {
              const next = [...v];
              next[i] = e.target.value;
              onChange(next.some((n) => n.trim()) ? next : null);
            }}
          />
        </div>
      ))}
      {hint && <span className="text-sm text-cream-muted">{hint}</span>}
    </fieldset>
  );
}

export function LanguagesPicker({
  value,
  onChange,
  legend = "Languages",
}: {
  value: Language[] | null;
  onChange: (v: Language[] | null) => void;
  legend?: string;
}) {
  const rows = value ?? [];
  const update = (next: Language[]) => onChange(next.length ? next : null);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm text-cream-muted">{legend}</legend>
      <datalist id="language-list">
        {COMMON_LANGUAGES.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
          <input
            id={`language_${i}`}
            className="field min-w-0"
            list="language-list"
            autoCapitalize="words"
            placeholder="Language"
            aria-label={`Language ${i + 1}`}
            value={r.name}
            onChange={(e) => update(rows.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))}
          />
          <select
            id={`language_${i}_level`}
            className="field w-auto min-w-0"
            aria-label={`How well, language ${i + 1}`}
            value={r.level}
            onChange={(e) => update(rows.map((x, k) => (k === i ? { ...x, level: e.target.value as Language["level"] } : x)))}
          >
            {LANGUAGE_LEVELS.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="min-h-11 min-w-11 rounded-lg border border-wine-line text-cream-muted"
            aria-label={`Remove language ${i + 1}`}
            onClick={() => update(rows.filter((_, k) => k !== i))}
          >
            ×
          </button>
        </div>
      ))}
      {rows.length < 8 && (
        <button
          type="button"
          className="self-start min-h-11 rounded-full border-2 border-wine-line px-4 text-sm font-semibold"
          onClick={() => update([...rows, { name: "", level: rows.length ? "fluent" : "native" }])}
        >
          + Add a language
        </button>
      )}
    </fieldset>
  );
}

export function RelocatePicker({
  value,
  onChange,
  legend = "Could they move country?",
}: {
  value: "yes" | "maybe" | "no" | null;
  onChange: (v: "yes" | "maybe" | "no" | null) => void;
  legend?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm text-cream-muted">{legend}</legend>
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(RELOCATE_LABELS) as ("yes" | "maybe" | "no")[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={value === k}
            onClick={() => onChange(value === k ? null : k)}
            className={`min-h-12 rounded-xl border-2 font-semibold ${value === k ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
          >
            {RELOCATE_LABELS[k]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function HairPicker({
  value,
  onChange,
  legend = "Hair colour",
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  legend?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm text-cream-muted">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {HAIR.map((h) => (
          <button
            key={h.key}
            type="button"
            aria-pressed={value === h.key}
            onClick={() => onChange(value === h.key ? null : h.key)}
            className={`min-h-11 rounded-full border-2 px-4 text-sm font-semibold ${value === h.key ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
          >
            {h.label}
          </button>
        ))}
      </div>
    </fieldset>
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
