"use client";

import { useState } from "react";
import { REJECT_REASONS, type Idea } from "@/lib/people";

type Value = Pick<Idea, "rejected_by" | "reject_reasons" | "reject_note">;

/** Who said no to an idea, and why. Saving also moves the idea to Archived. */
export function RejectPanel({
  ideaId,
  nameA,
  nameB,
  initial,
  onSave,
  onCancel,
}: {
  ideaId: string;
  nameA: string;
  nameB: string;
  initial: Value;
  onSave: (v: Value) => Promise<void>;
  onCancel: () => void;
}) {
  const [by, setBy] = useState<Value["rejected_by"]>(initial.rejected_by);
  const [reasons, setReasons] = useState<string[]>(initial.reject_reasons ?? []);
  const [note, setNote] = useState(initial.reject_note ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const opt = (v: Value["rejected_by"], label: string) => (
    <button
      key={String(v)}
      type="button"
      aria-pressed={by === v}
      onClick={() => setBy(v)}
      className={`min-h-12 min-w-0 truncate rounded-xl border-2 px-2 text-sm font-semibold ${by === v ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-wine-line p-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-bold">Who said no?</legend>
        <div className="grid grid-cols-3 gap-2">
          {opt("a", nameA)}
          {opt("b", nameB)}
          {opt("both", "Both")}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-bold">Reason for rejection</legend>
        <div className="flex flex-wrap gap-2">
          {REJECT_REASONS.map((r) => {
            const on = reasons.includes(r);
            return (
              <button
                key={r}
                type="button"
                aria-pressed={on}
                onClick={() => setReasons((x) => (on ? x.filter((y) => y !== r) : [...x, r]))}
                className={`min-h-11 rounded-full border-2 px-3.5 text-sm font-semibold ${on ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
              >
                {on ? "✓ " : ""}
                {r}
              </button>
            );
          })}
        </div>
      </fieldset>
      <textarea
        id={`reject-note-${ideaId}`}
        rows={2}
        className="field"
        maxLength={600}
        placeholder="In their words, e.g. “wanted someone more outgoing”"
        aria-label="What they said"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {err && (
        <p role="alert" className="rounded-lg bg-cream px-3 py-2 text-sm font-semibold text-wine">
          {err}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy || !by}
          className="btn-primary flex-1"
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              await onSave({ rejected_by: by, reject_reasons: reasons.length ? reasons : null, reject_note: note.trim() || null });
            } catch {
              setErr("Couldn't save. Check your signal and try again.");
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : by ? "Save and archive" : "Choose who said no"}
        </button>
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
