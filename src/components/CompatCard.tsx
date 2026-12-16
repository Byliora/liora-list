"use client";

import { useState } from "react";
import type { Compat } from "@/lib/compat";

export function compatWord(p: number): string {
  return p >= 85 ? "Strong match" : p >= 70 ? "Good match" : p >= 50 ? "Worth a thought" : "A stretch";
}

/** The potential meter: a 0–100% bar with a marker where this pair sits. */
export function PotentialMeter({ percent, compact = false }: { percent: number; compact?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className={compact ? "text-sm font-bold" : "text-sm font-bold uppercase tracking-wide text-cream-muted"}>Potential</span>
        <span className="flex items-baseline gap-2">
          <span className={`font-display font-bold italic tabular-nums ${compact ? "text-xl" : "text-3xl"}`}>{percent}%</span>
          <span className={`italic text-blush ${compact ? "text-sm" : "font-display text-lg"}`}>{compatWord(percent)}</span>
        </span>
      </div>
      <div
        role="meter"
        aria-label="Potential"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%, ${compatWord(percent)}`}
        className={`relative overflow-hidden rounded-full bg-wine-line ${compact ? "h-2" : "h-3"}`}
      >
        <div className="h-full rounded-full bg-[linear-gradient(90deg,#d7263d,#fd5068)] transition-[width] duration-500" style={{ width: `${Math.max(2, percent)}%` }} />
      </div>
      {!compact && (
        <div className="flex justify-between text-xs text-cream-muted" aria-hidden="true">
          <span>0%</span>
          <span>50%</span>
          <span>100%</span>
        </div>
      )}
    </div>
  );
}

function Breakdown({ compat }: { compat: Compat }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {compat.parts.map((p) => (
        <li key={p.key} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-bold">{p.label}</span>
            <span className="tabular-nums text-cream-muted">{p.score == null ? "Not known" : `${Math.round(p.score * 100)}%`}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-wine-line" aria-hidden="true">
            {p.score != null && <div className="h-full rounded-full bg-[linear-gradient(90deg,#d7263d,#fd5068)]" style={{ width: `${Math.max(4, p.score * 100)}%` }} />}
          </div>
          <span className="text-xs text-cream-muted">{p.note}</span>
        </li>
      ))}
    </ul>
  );
}

/** Full card, shown while choosing a pair. */
export function CompatCard({ compat }: { compat: Compat }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-wine-line p-4">
      {compat.percent == null ? (
        <p className="text-sm text-cream-muted">Not enough filled in yet to show their potential. Add age, religious level, location or hair to their profiles.</p>
      ) : (
        <div className="flex flex-col gap-1">
          <PotentialMeter percent={compat.percent} />
          <span className="text-xs text-cream-muted">Based on {compat.known} of {compat.parts.length} things filled in</span>
        </div>
      )}
      <Breakdown compat={compat} />
    </div>
  );
}

/** Meter on a saved idea or suggestion; tap "Why" to see the breakdown. */
export function CompatPill({ compat }: { compat: Compat }) {
  const [open, setOpen] = useState(false);
  if (compat.percent == null) return <p className="text-sm text-cream-muted">Potential: not enough filled in yet</p>;
  return (
    <div className="flex flex-col gap-2">
      <PotentialMeter percent={compat.percent} compact />
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-10 items-center gap-1 self-start text-sm text-cream-muted underline underline-offset-4">
        {open ? "Hide why" : "Why?"}
      </button>
      {open && <Breakdown compat={compat} />}
    </div>
  );
}
