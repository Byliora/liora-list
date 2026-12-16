"use client";

import { useId, useMemo, useState } from "react";
import { fullName, type Person } from "@/lib/people";

type P = Pick<Person, "id" | "first_name" | "surname" | "gender" | "photo_path">;

function Face({ p, url, size }: { p: P; url?: string; size: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={`${size} shrink-0 rounded-lg object-cover`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-lg bg-wine text-xs font-bold text-cream`}>
      {p.first_name[0]}
      {p.surname[0]}
    </span>
  );
}

/** Type a few letters of a first name or surname and pick from what comes up. */
export function PersonSearch({
  id,
  label,
  placeholder,
  people,
  photos = {},
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  people: P[];
  /** photo_path -> signed URL */
  photos?: Record<string, string>;
  value: string;
  onChange: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const chosen = people.find((p) => p.id === value);

  const results = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return people
      .filter((p) => {
        const n = fullName(p).toLowerCase();
        return words.every((w) => n.includes(w));
      })
      .sort((a, b) => {
        // Names that start with what she typed come first.
        const s = (p: P) => (fullName(p).toLowerCase().split(/\s+/).some((part) => part.startsWith(words[0])) ? 0 : 1);
        return s(a) - s(b) || fullName(a).localeCompare(fullName(b));
      })
      .slice(0, 8);
  }, [q, people]);

  function pick(p: P) {
    onChange(p.id);
    setQ("");
    setOpen(false);
  }

  if (chosen) {
    return (
      <div className="flex min-h-12 items-center justify-between gap-2 rounded-xl border-2 border-cream bg-cream py-1 pl-1 pr-1 text-wine">
        <Face p={chosen} url={chosen.photo_path ? photos[chosen.photo_path] : undefined} size="h-12 w-10" />
        <span className="min-w-0 flex-1 truncate font-bold">
          <span className="sr-only">{label}: </span>
          {fullName(chosen)}
        </span>
        <button type="button" onClick={() => onChange("")} className="min-h-10 shrink-0 rounded-lg px-3 text-sm font-semibold underline underline-offset-4" aria-label={`Change ${label.toLowerCase()}`}>
          Change
        </button>
      </div>
    );
  }

  const showList = open && q.trim().length > 0;
  return (
    <div className="relative">
      <input
        id={id}
        type="search"
        className="field"
        role="combobox"
        aria-label={label}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="words"
        placeholder={placeholder}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!showList || !results.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => (i + 1) % results.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => (i - 1 + results.length) % results.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            pick(results[active]);
          }
        }}
      />
      {showList && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-xl bg-cream p-1 text-wine shadow-xl">
          {results.length === 0 && <li className="px-3 py-3 text-sm">No one called that.</li>}
          {results.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                // mousedown so the pick lands before the input loses focus
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(p);
                }}
                className={`flex min-h-14 w-full items-center gap-3 rounded-lg px-2 text-left font-semibold ${i === active ? "bg-blush" : ""}`}
              >
                <Face p={p} url={p.photo_path ? photos[p.photo_path] : undefined} size="h-12 w-10" />
                <span className="min-w-0 flex-1 truncate">{fullName(p)}</span>
                <span className="shrink-0 text-xs font-normal opacity-70">{p.gender === "male" ? "Man" : "Woman"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
