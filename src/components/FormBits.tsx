"use client";

import { useState, type ReactNode } from "react";
import { COMMON_LANGUAGES, HAIR, ageGapText, cmToFtIn, ftInToCm, LANGUAGE_LEVELS, RELOCATE_LABELS, type Language } from "@/lib/people";

// Form building blocks shared by the private profile form and the public "By Liora" form.

export function Section({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="card group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 text-lg font-bold">
        {title}
        <span aria-hidden="true" className="text-cream-muted transition group-open:rotate-180">⌄</span>
      </summary>
      <div className="flex flex-col gap-6 px-4 pb-5 pt-1">{children}</div>
    </details>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-cream">{label}</span>
      {children}
      {hint && <span className="-mt-0.5 text-xs leading-snug text-cream-muted/70">{hint}</span>}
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
        <span className="text-xs leading-snug text-cream-muted/70">{hint}</span>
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

/** A dropdown that adds one item and then resets, so lists stay short. "Other…" lets them type one in. */
function AddSelect({
  id,
  label,
  options,
  onAdd,
  allowOther = false,
}: {
  id: string;
  label: string;
  options: string[];
  onAdd: (v: string) => void;
  allowOther?: boolean;
}) {
  const [typing, setTyping] = useState(false);
  const [own, setOwn] = useState("");
  const addOwn = () => {
    const v = own.trim().slice(0, 40);
    if (v) onAdd(v);
    setOwn("");
    setTyping(false);
  };
  if (typing)
    return (
      <div className="flex gap-2">
        <input
          id={`${id}_own`}
          className="field min-w-0 flex-1"
          maxLength={40}
          autoCapitalize="words"
          autoFocus
          placeholder="Type it here"
          aria-label={label}
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addOwn();
            }
          }}
        />
        <button type="button" onClick={addOwn} className="min-h-12 shrink-0 rounded-xl bg-cream px-4 font-semibold text-wine">
          Add
        </button>
        <button type="button" onClick={() => setTyping(false)} aria-label="Cancel" className="min-h-12 shrink-0 rounded-xl border border-wine-line px-3 text-cream-muted">
          ×
        </button>
      </div>
    );
  return (
    <select
      id={id}
      aria-label={label}
      className="field text-cream-muted"
      value=""
      onChange={(e) => {
        const v = e.target.value;
        if (v === "__other") setTyping(true);
        else if (v) onAdd(v);
      }}
    >
      <option value="">+ {label}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
      {allowOther && <option value="__other">Other…</option>}
    </select>
  );
}

const ROW = "flex min-h-12 items-center gap-1 rounded-xl border border-wine-line bg-[color-mix(in_srgb,var(--wine-band)_55%,transparent)] pl-3 pr-1";
const X = "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl text-cream-muted";

/** Languages as a short list: pick from a dropdown, then say how well. */
export function LanguagesPicker({
  value,
  onChange,
  legend = "Languages",
}: {
  value: Language[] | null;
  onChange: (v: Language[] | null) => void;
  legend?: string;
}) {
  const rows = (value ?? []).filter((r) => r.name.trim());
  const update = (next: Language[]) => onChange(next.length ? next : null);
  const has = (n: string) => rows.some((r) => r.name.trim().toLowerCase() === n.toLowerCase());
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold text-cream">{legend}</legend>
      {rows.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {rows.map((r, i) => (
            <li key={r.name} className={ROW}>
              <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
              <select
                aria-label={`How well: ${r.name}`}
                className="h-10 rounded-lg border-0 bg-transparent px-2 text-right text-sm text-cream-muted"
                value={r.level}
                onChange={(e) => update(rows.map((x, k) => (k === i ? { ...x, level: e.target.value as Language["level"] } : x)))}
              >
                {LANGUAGE_LEVELS.map((l) => (
                  <option key={l.key} value={l.key}>
                    {l.label}
                  </option>
                ))}
              </select>
              <button type="button" className={X} aria-label={`Remove ${r.name}`} onClick={() => update(rows.filter((_, k) => k !== i))}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {rows.length < 10 && (
        <AddSelect
          id="language_add"
          label="Add a language"
          options={COMMON_LANGUAGES.filter((l) => !has(l))}
          allowOther
          onAdd={(n) => !has(n) && update([...rows, { name: n, level: rows.length ? "fluent" : "native" }])}
        />
      )}
    </fieldset>
  );
}

/** Several picks from a list, shown as small removable tags with one "+ Add" dropdown. */
export function PickList({
  id,
  legend,
  hint,
  options,
  value,
  onChange,
  max = 20,
  allowOther = false,
  addLabel = "Add",
}: {
  id: string;
  legend: string;
  hint?: string;
  options: string[];
  value: string[] | null;
  onChange: (v: string[] | null) => void;
  max?: number;
  allowOther?: boolean;
  addLabel?: string;
}) {
  const chosen = value ?? [];
  const has = (v: string) => chosen.some((c) => c.toLowerCase() === v.toLowerCase());
  const update = (next: string[]) => onChange(next.length ? next : null);
  return (
    <fieldset className="flex flex-col gap-2" id={id}>
      <legend className="mb-1 text-sm font-semibold text-cream">{legend}</legend>
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chosen.map((c) => (
            <li key={c} className="flex min-h-10 items-center gap-0.5 rounded-full bg-cream pl-3.5 text-sm font-semibold text-wine">
              {c}
              <button type="button" aria-label={`Remove ${c}`} onClick={() => update(chosen.filter((x) => x !== c))} className="flex h-10 w-9 items-center justify-center rounded-full text-lg">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {chosen.length < max && (
        <AddSelect id={`${id}_add`} label={addLabel} options={options.filter((o) => !has(o))} allowOther={allowOther} onAdd={(v) => !has(v) && update([...chosen, v])} />
      )}
      {hint && <span className="text-xs leading-snug text-cream-muted/70">{hint}</span>}
    </fieldset>
  );
}

/**
 * Pick up to `max` from a list, in order of importance. Each choice shows its rank,
 * and can be moved up, moved down or removed.
 */
export function RankedPicker({
  id,
  legend,
  hint,
  options,
  value,
  onChange,
  max = 5,
}: {
  id: string;
  legend: string;
  hint?: string;
  options: string[];
  value: string[] | null;
  onChange: (v: string[] | null) => void;
  max?: number;
}) {
  const chosen = value ?? [];
  const update = (next: string[]) => onChange(next.length ? next : null);
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= chosen.length) return;
    const next = [...chosen];
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
  };
  const full = chosen.length >= max;
  return (
    <fieldset className="flex flex-col gap-2" id={id}>
      <legend className="mb-1 text-sm font-semibold text-cream">{legend}</legend>
      {hint && <span className="-mt-1 text-xs italic text-blush/90">{hint}</span>}
      {chosen.length > 0 && (
        <ol className="flex flex-col gap-1.5" aria-label={`${legend}, in order`}>
          {chosen.map((t, i) => (
            <li key={t} className={ROW}>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cream text-xs font-bold text-wine" aria-hidden="true">
                {i + 1}
              </span>
              <span className="ml-1.5 min-w-0 flex-1 truncate font-semibold">
                <span className="sr-only">Number {i + 1}: </span>
                {t}
              </span>
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${t} up`} className={`${X} disabled:opacity-20`}>
                ↑
              </button>
              <button type="button" disabled={i === chosen.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${t} down`} className={`${X} disabled:opacity-20`}>
                ↓
              </button>
              <button type="button" onClick={() => update(chosen.filter((x) => x !== t))} aria-label={`Remove ${t}`} className={X}>
                ×
              </button>
            </li>
          ))}
        </ol>
      )}
      {full ? (
        <span className="text-xs text-cream-muted/70">All {max} chosen. Remove one to pick another.</span>
      ) : (
        <AddSelect
          id={`${id}_add`}
          label={`Add trait ${chosen.length + 1} of ${max}`}
          options={options.filter((o) => !chosen.includes(o))}
          onAdd={(v) => update([...chosen, v])}
        />
      )}
    </fieldset>
  );
}

/** A row of buttons where one (or none) is chosen; tap again to clear. */
export function Choice<T extends string | boolean | number>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T | null) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold text-cream">{legend}</legend>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(value === o.value ? null : o.value)}
            className={`min-h-12 rounded-xl border-2 px-1 font-semibold ${value === o.value ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Do they have children, and how many. 0 = none. */
export function KidsPicker({ value, onChange, you = false }: { value: number | null; onChange: (v: number | null) => void; you?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <Choice
        legend={you ? "Do you have children?" : "Do they have children?"}
        options={[
          { value: "no", label: "No" },
          { value: "yes", label: "Yes" },
        ]}
        value={value == null ? null : value === 0 ? "no" : "yes"}
        onChange={(v) => onChange(v == null ? null : v === "no" ? 0 : Math.max(1, value ?? 1))}
      />
      {value != null && value > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold text-cream">How many?</legend>
          <div className="grid grid-cols-6 gap-2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={value === n}
                aria-label={n === 6 ? "6 or more" : String(n)}
                onClick={() => onChange(n)}
                className={`min-h-11 rounded-xl border-2 font-bold ${value === n ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
              >
                {n === 6 ? "6+" : n}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

/** A minimum height, typed in cm or in feet and inches, like the Height field. */
export function MinHeight({ value, onChange, label }: { value: number | null; onChange: (v: number | null) => void; label: string }) {
  const ft = value ? cmToFtIn(value) : null;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold text-cream">{label}</legend>
      <div className="grid grid-cols-3 gap-2">
        <input
          id="pref_height_min"
          type="number"
          inputMode="numeric"
          placeholder="cm"
          className="field"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
          aria-label="Minimum height in cm"
        />
        <input
          id="pref_height_min_ft"
          type="number"
          inputMode="numeric"
          placeholder="ft"
          className="field"
          value={ft?.ft ?? ""}
          onChange={(e) => {
            const f = Number(e.target.value || 0);
            onChange(f ? ftInToCm(f, ft?.inch ?? 0) : null);
          }}
          aria-label="Minimum height feet"
        />
        <input
          id="pref_height_min_in"
          type="number"
          inputMode="numeric"
          placeholder="in"
          className="field"
          value={ft?.inch ?? ""}
          onChange={(e) => onChange(ftInToCm(ft?.ft ?? 5, Number(e.target.value || 0)))}
          aria-label="Minimum height inches"
        />
      </div>
      <span className="text-xs leading-snug text-cream-muted/70">{ft ? `${value} cm = ${ft.ft}ft ${ft.inch}in` : "Leave empty for no minimum."}</span>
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
      <legend className="mb-1 text-sm font-semibold text-cream">{legend}</legend>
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
      <legend className="mb-1 text-sm font-semibold text-cream">{legend}</legend>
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
      <legend className="mb-1 text-sm font-semibold text-cream">{legend}</legend>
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
      <span className="text-xs leading-snug text-cream-muted/70">{hint ?? (chosen.length ? "" : "Nothing ticked = no preference.")}</span>
    </fieldset>
  );
}
