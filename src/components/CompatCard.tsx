"use client";

import { useState } from "react";
import type { Compat } from "@/lib/compat";

export function compatWord(p: number): string {
  return p >= 85 ? "Strong match" : p >= 70 ? "Good match" : p >= 50 ? "Worth a thought" : "A stretch";
}

function Ring({ percent, size = 64 }: { percent: number; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="shrink-0 -rotate-90">
      <defs>
        <linearGradient id="compat-grad" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#d7263d" />
          <stop offset="100%" stopColor="#fd5068" />
        </linearGradient>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--wine-line)" strokeWidth="6" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="url(#compat-grad)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${(c * percent) / 100} ${c}`}
      />
    </svg>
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
        <p className="text-sm text-cream-muted">Not enough filled in yet to give a score. Add age, religious level, location or hair to their profiles.</p>
      ) : (
        <div className="flex items-center gap-4">
          <div className="relative">
            <Ring percent={compat.percent} />
            <span className="absolute inset-0 flex items-center justify-center font-display text-xl font-bold italic">{compat.percent}%</span>
          </div>
          <div className="flex flex-col">
            <span className="font-display text-2xl italic text-blush">{compatWord(compat.percent)}</span>
            <span className="text-xs text-cream-muted">Based on {compat.known} of {compat.parts.length} things filled in</span>
          </div>
        </div>
      )}
      <Breakdown compat={compat} />
    </div>
  );
}

/** Small pill on a saved idea; tap to see why. */
export function CompatPill({ compat }: { compat: Compat }) {
  const [open, setOpen] = useState(false);
  if (compat.percent == null) return null;
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center gap-3 self-start rounded-full border border-wine-line py-1 pl-1 pr-4"
      >
        <span className="relative">
          <Ring percent={compat.percent} size={36} />
          <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">{compat.percent}</span>
        </span>
        <span className="text-sm font-bold">{compatWord(compat.percent)}</span>
        <span aria-hidden="true" className={`text-cream-muted transition ${open ? "rotate-180" : ""}`}>⌄</span>
      </button>
      {open && <Breakdown compat={compat} />}
    </div>
  );
}
