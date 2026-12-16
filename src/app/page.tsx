"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { Shell } from "@/components/Shell";
import { StatusPill } from "@/components/StatusPill";
import { StatsPanel } from "@/components/StatsPanel";
import { useSettings } from "@/lib/settings";
import { ZodiacBadge } from "@/components/ZodiacBadge";
import { PhotoCarousel } from "@/components/PhotoCarousel";
import { db } from "@/lib/supabase";
import { AgeRange, ChipPicker, DualRange } from "@/components/FormBits";
import {
  COMMUNITIES,
  HAIR,
  KOSHER_LABELS,
  RELIGIOUS_LABELS,
  STATUSES,
  ageOf,
  ageText,
  cmToFtIn,
  fullName,
  heightText,
  type Person,
} from "@/lib/people";

type Row = Pick<
  Person,
  | "id"
  | "first_name"
  | "surname"
  | "gender"
  | "date_of_birth"
  | "birth_year"
  | "approx_age"
  | "city"
  | "country"
  | "height_cm"
  | "status"
  | "photo_path"
  | "photo_paths"
  | "religious_level"
  | "kosher_level"
  | "community"
  | "hair"
  | "can_relocate"
  | "languages"
  | "occupation"
  | "education"
  | "hobbies"
  | "created_at"
>;

type Sort = "young" | "old" | "name" | "new";
type Filters = {
  ageMin: number | null;
  ageMax: number | null;
  hMin: number | null;
  hMax: number | null;
  religious: number[] | null;
  kosher: number[] | null;
  community: string[] | null;
  hair: string[] | null;
  relocate: boolean;
  language: string | null;
  statuses: string[] | null;
};
const NO_FILTERS: Filters = {
  ageMin: null,
  ageMax: null,
  hMin: null,
  hMax: null,
  religious: null,
  kosher: null,
  community: null,
  hair: null,
  relocate: false,
  language: null,
  statuses: null,
};
const H_FLOOR = 140;
const H_CEIL = 200;

function countFilters(f: Filters): number {
  return [
    f.ageMin != null || f.ageMax != null,
    f.hMin != null || f.hMax != null,
    !!f.religious?.length,
    !!f.kosher?.length,
    !!f.community?.length,
    !!f.hair?.length,
    f.relocate,
    !!f.language,
    !!f.statuses?.length,
  ].filter(Boolean).length;
}

/** Keeps the list as she left it when she comes back from a profile (this tab only). */
const KEY = "people-list-view";
type Saved = {
  q: string;
  gender: "all" | "male" | "female";
  avail: Avail;
  sort: Sort;
  filters: Filters;
};
function loadSaved(): Partial<Saved> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Partial<Saved>;
  } catch {
    return {};
  }
}

/** Not free to be suggested right now: shown greyed out, after everyone who is. */
const UNAVAILABLE = new Set<string>([
  "Dating",
  "On hold",
  "Engaged",
  "Married",
  "Withdrawn",
]);
type Avail = "available" | "all" | "unavailable";

function PeopleList() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved] = useState(loadSaved);
  const [q, setQ] = useState(saved.q ?? "");
  const [gender, setGender] = useState<"all" | "male" | "female">(
    saved.gender ?? "all",
  );
  const [avail, setAvail] = useState<Avail>(saved.avail ?? "all");
  const [sort, setSort] = useState<Sort>(saved.sort ?? "young");
  const [filters, setFilters] = useState<Filters>({
    ...NO_FILTERS,
    ...saved.filters,
  });
  const [showFilters, setShowFilters] = useState(false);
  const setF = <K extends keyof Filters>(k: K, v: Filters[K]) =>
    setFilters((f) => ({ ...f, [k]: v }));
  const nFilters = countFilters(filters);
  useEffect(() => {
    try {
      sessionStorage.setItem(
        KEY,
        JSON.stringify({ q, gender, avail, sort, filters } satisfies Saved),
      );
    } catch {
      /* private mode: fine, just not remembered */
    }
  }, [q, gender, avail, sort, filters]);
  const [country, setCountry] = useState<string | null>(null);
  const { settings, save: saveSettings } = useSettings();
  const [viewChoice, setViewChoice] = useState<"cards" | "list" | null>(null);
  const view = viewChoice ?? settings.people_view;
  function chooseView(v: "cards" | "list") {
    setViewChoice(v);
    saveSettings({ people_view: v });
  }
  const [pending, setPending] = useState(0);
  const [ideas, setIdeas] = useState<
    { person_a: string | null; person_b: string | null }[]
  >([]);

  useEffect(() => {
    (async () => {
      const { data, error } = await db()
        .from("people")
        .select(
          "id,first_name,surname,gender,date_of_birth,birth_year,approx_age,city,country,height_cm,status,photo_path,photo_paths,religious_level,kosher_level,community,hair,can_relocate,languages,occupation,education,hobbies,created_at",
        )
        .order("first_name");
      if (error) {
        setError(
          "Couldn't load people. Check your signal and reload the page.",
        );
        return;
      }
      setRows(data as Row[]);
      const { count } = await db()
        .from("submissions")
        .select("id", { count: "exact", head: true });
      setPending(count ?? 0);
      const { data: i } = await db().from("ideas").select("person_a,person_b");
      setIdeas(i ?? []);
      // Every photo, so cards can be swiped through.
      const paths = [
        ...new Set(
          (data as Row[]).flatMap((r) => [
            ...(r.photo_path ? [r.photo_path] : []),
            ...(r.photo_paths ?? []),
          ]),
        ),
      ];
      if (paths.length) {
        const { data: signed } = await db()
          .storage.from("photos")
          .createSignedUrls(paths, 60 * 10);
        const map: Record<string, string> = {};
        signed?.forEach((s) => {
          if (s.path && s.signedUrl) map[s.path] = s.signedUrl;
        });
        setPhotos(map);
      }
    })();
  }, []);

  const languages = useMemo(
    () =>
      [
        ...new Set(
          (rows ?? [])
            .flatMap((r) => (r.languages ?? []).map((l) => l.name.trim()))
            .filter(Boolean),
        ),
      ].sort(),
    [rows],
  );

  const shown = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    const f = filters;
    const today = new Date();
    const list = rows.filter((r) => {
      if (gender !== "all" && r.gender !== gender) return false;
      if (avail === "available" && UNAVAILABLE.has(r.status)) return false;
      if (avail === "unavailable" && !UNAVAILABLE.has(r.status)) return false;
      if (f.statuses?.length && !f.statuses.includes(r.status)) return false;
      if (
        needle &&
        !`${fullName(r)} ${r.occupation ?? ""} ${r.education ?? ""} ${(r.hobbies ?? []).join(" ")}`
          .toLowerCase()
          .includes(needle)
      )
        return false;
      if (country && r.country !== country) return false;
      // A filter that's set leaves out people whose answer isn't known yet.
      if (f.ageMin != null || f.ageMax != null) {
        const a = ageOf(r, today);
        if (!a) return false;
        if (f.ageMin != null && a.age < f.ageMin) return false;
        if (f.ageMax != null && a.age > f.ageMax) return false;
      }
      if (f.hMin != null || f.hMax != null) {
        if (!r.height_cm) return false;
        if (f.hMin != null && r.height_cm < f.hMin) return false;
        if (f.hMax != null && r.height_cm > f.hMax) return false;
      }
      if (
        f.religious?.length &&
        !(r.religious_level && f.religious.includes(r.religious_level))
      )
        return false;
      if (
        f.kosher?.length &&
        !(r.kosher_level && f.kosher.includes(r.kosher_level))
      )
        return false;
      if (
        f.community?.length &&
        !r.community?.some((c) => f.community!.includes(c))
      )
        return false;
      if (f.hair?.length && !(r.hair && f.hair.includes(r.hair))) return false;
      if (f.relocate && r.can_relocate !== "yes" && r.can_relocate !== "maybe")
        return false;
      if (
        f.language &&
        !r.languages?.some(
          (l) => l.name.trim().toLowerCase() === f.language!.toLowerCase(),
        )
      )
        return false;
      return true;
    });
    const age = (r: Row) => ageOf(r, today)?.age ?? null;
    return list.sort((a, b) => {
      // Everyone available first; the greyed-out ones follow.
      const u =
        Number(UNAVAILABLE.has(a.status)) - Number(UNAVAILABLE.has(b.status));
      if (u) return u;
      if (sort === "name") return fullName(a).localeCompare(fullName(b));
      if (sort === "new") return b.created_at.localeCompare(a.created_at);
      const x = age(a);
      const y = age(b);
      // Unknown ages go last either way.
      if (x == null || y == null)
        return x == null && y == null
          ? fullName(a).localeCompare(fullName(b))
          : x == null
            ? 1
            : -1;
      return (
        (sort === "young" ? x - y : y - x) ||
        fullName(a).localeCompare(fullName(b))
      );
    });
  }, [rows, q, gender, avail, country, filters, sort]);
  const free = shown.filter((r) => !UNAVAILABLE.has(r.status));
  const away = shown.filter((r) => UNAVAILABLE.has(r.status));

  return (
    <Shell
      title="People"
      action={
        <Link
          href="/person?new=1"
          className="btn-primary flex items-center !min-h-11 text-sm"
        >
          + Add person
        </Link>
      }
    >
      <div className="flex flex-col gap-2">
        <input
          id="search"
          type="search"
          placeholder="Search name, job, studies or hobby"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="field"
          aria-label="Search name, job, studies or hobby"
        />
        <div
          className="grid grid-cols-3 rounded-2xl border border-wine-line p-1"
          role="group"
          aria-label="Show"
        >
          {(
            [
              ["all", "Everyone"],
              ["female", "Women"],
              ["male", "Men"],
            ] as const
          ).map(([g, l]) => (
            <button
              key={g}
              type="button"
              aria-pressed={gender === g}
              onClick={() => setGender(g)}
              className={`min-h-11 rounded-xl text-base font-bold ${gender === g ? "bg-cream text-wine" : "text-cream-muted"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <div
          className="grid grid-cols-3 rounded-2xl border border-wine-line p-1"
          role="group"
          aria-label="Availability"
        >
          {(
            [
              ["available", "Available"],
              ["all", "All"],
              ["unavailable", "Unavailable"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              aria-pressed={avail === v}
              onClick={() => setAvail(v)}
              className={`min-h-11 rounded-xl text-sm font-bold ${avail === v ? "bg-cream text-wine" : "text-cream-muted"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <select
          id="sort"
          aria-label="Order"
          className="field"
          value={sort}
          onChange={(e) => setSort(e.target.value as Sort)}
        >
          <option value="young">Order: youngest first</option>
          <option value="old">Order: oldest first</option>
          <option value="name">Order: name A–Z</option>
          <option value="new">Order: newest added</option>
        </select>
        <button
          type="button"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((v) => !v)}
          className={`flex min-h-12 items-center justify-between rounded-xl border-2 px-4 font-bold ${nFilters ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
        >
          <span>{nFilters ? `Filters · ${nFilters} on` : "More filters"}</span>
          <span
            aria-hidden="true"
            className={`transition ${showFilters ? "rotate-180" : ""}`}
          >
            ⌄
          </span>
        </button>
        {showFilters && (
          <div className="card flex flex-col gap-4 p-4">
            <ChipPicker
              legend="Status"
              hint=" "
              options={STATUSES.map((st) => ({
                value: st as string,
                label: st,
              }))}
              value={filters.statuses}
              onChange={(v) => setF("statuses", v)}
            />
            <AgeRange
              label="Age"
              min={filters.ageMin}
              max={filters.ageMax}
              clearLabel="Clear"
              onChange={(lo, hi) =>
                setFilters((f) => ({ ...f, ageMin: lo, ageMax: hi }))
              }
            />
            <DualRange
              id="height"
              label="Height"
              floor={H_FLOOR}
              ceil={H_CEIL}
              lo={filters.hMin}
              hi={filters.hMax}
              onChange={(lo, hi) =>
                setFilters((f) => ({ ...f, hMin: lo, hMax: hi }))
              }
              text={(lo, hi) => {
                if (lo == null && hi == null) return "Any";
                const ft = (cm: number) => {
                  const x = cmToFtIn(cm);
                  return `${x.ft}'${x.inch}"`;
                };
                if (hi == null) return `${lo} cm+ (${ft(lo!)})`;
                if (lo == null) return `Up to ${hi} cm (${ft(hi)})`;
                return `${lo}–${hi} cm`;
              }}
              ticks={[`${H_FLOOR}`, "160", "180", `${H_CEIL}+`]}
              minLabel="Shortest"
              maxLabel="Tallest"
              hint="e.g. drag the left handle to 180 for 180 cm and taller."
              clearLabel="Clear"
            />
            <ChipPicker
              legend="Religious level"
              hint=" "
              options={Object.entries(RELIGIOUS_LABELS).map(([v, l]) => ({
                value: Number(v),
                label: l,
              }))}
              value={filters.religious}
              onChange={(v) => setF("religious", v)}
            />
            <ChipPicker
              legend="Kosher"
              hint=" "
              options={Object.entries(KOSHER_LABELS).map(([v, l]) => ({
                value: Number(v),
                label: l,
              }))}
              value={filters.kosher}
              onChange={(v) => setF("kosher", v)}
            />
            <ChipPicker
              legend="Type"
              hint=" "
              options={COMMUNITIES.map((c) => ({
                value: c.key as string,
                label: c.label,
              }))}
              value={filters.community}
              onChange={(v) => setF("community", v)}
            />
            <ChipPicker
              legend="Hair colour"
              hint=" "
              options={HAIR.map((h) => ({
                value: h.key as string,
                label: h.label,
              }))}
              value={filters.hair}
              onChange={(v) => setF("hair", v)}
            />
            <button
              type="button"
              aria-pressed={filters.relocate}
              onClick={() => setF("relocate", !filters.relocate)}
              className={`min-h-12 rounded-xl border-2 px-4 text-left font-semibold ${filters.relocate ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
            >
              {filters.relocate ? "✓ " : ""}Could move country (yes or maybe)
            </button>
            {languages.length > 0 && (
              <label className="flex flex-col gap-1">
                <span className="text-sm text-cream-muted">Speaks</span>
                <select
                  id="filter-language"
                  className="field"
                  value={filters.language ?? ""}
                  onChange={(e) => setF("language", e.target.value || null)}
                >
                  <option value="">Any language</option>
                  {languages.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
            )}
            <p className="text-sm text-cream-muted">
              People who haven&apos;t answered a question are left out while
              that filter is on.
            </p>
            {nFilters > 0 && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setFilters(NO_FILTERS)}
              >
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {pending > 0 && (
        <Link
          href="/submissions"
          className="flex items-center justify-between gap-3 rounded-2xl bg-cream px-4 py-3 font-bold text-wine active:opacity-80"
        >
          <span>
            {pending} new {pending === 1 ? "submission" : "submissions"} to
            review
          </span>
          <span aria-hidden="true">›</span>
        </Link>
      )}
      {rows && rows.length > 0 && (
        <StatsPanel
          people={rows}
          ideas={ideas}
          country={country}
          onCountry={setCountry}
        />
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-cream px-3 py-2 font-semibold text-wine"
        >
          {error}
        </p>
      )}
      {!rows && !error && <p className="text-cream-muted">Loading…</p>}
      {rows && rows.length === 0 && (
        <div className="card flex flex-col gap-3 p-5">
          <p className="font-display text-2xl italic text-blush">
            No one here yet
          </p>
          <p className="text-cream-muted">
            Add the first person you&apos;re working with. Only first name,
            surname and gender are needed; the rest can wait.
          </p>
          <Link
            href="/person?new=1"
            className="btn-primary flex items-center justify-center"
          >
            Add a person
          </Link>
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-cream-muted">
            {shown.length} {shown.length === 1 ? "person" : "people"}
          </p>
          <div
            className="flex rounded-xl border border-wine-line p-1"
            role="group"
            aria-label="Layout"
          >
            {(["cards", "list"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => chooseView(v)}
                aria-pressed={view === v}
                className={`min-h-10 rounded-lg px-4 text-sm font-bold ${view === v ? "bg-cream text-wine" : "text-cream-muted"}`}
              >
                {v === "cards" ? "Cards" : "List"}
              </button>
            ))}
          </div>
        </div>
      )}
      {rows && rows.length > 0 && shown.length === 0 && (
        <p className="text-cream-muted">No one matches these filters.</p>
      )}

      {[free, away].map((group, gi) =>
        group.length === 0 ? null : (
          <section
            key={gi}
            className="flex flex-col gap-3"
            aria-label={gi ? "Not available right now" : "Available"}
          >
            {gi === 1 && free.length > 0 && (
              <h2 className="mt-2 flex items-center gap-3 text-sm font-bold uppercase tracking-wide text-cream-muted">
                <span>Not available right now</span>
                <span aria-hidden="true" className="h-px flex-1 bg-wine-line" />
              </h2>
            )}
            {view === "cards" ? (
              <ul className="grid grid-cols-2 gap-3">
                {group.map((r) => {
                  const muted = UNAVAILABLE.has(r.status);
                  const age = ageText(r);
                  const photo = r.photo_path ? photos[r.photo_path] : undefined;
                  return (
                    <li key={r.id} className="min-w-0">
                      <Link
                        href={`/person?id=${r.id}`}
                        className={`card relative flex h-full flex-col overflow-hidden active:opacity-80 ${muted ? "muted-card" : ""}`}
                      >
                        <ZodiacBadge
                          dob={r.date_of_birth}
                          className="absolute right-2 top-2 z-[1]"
                        />
                        {photo ? (
                          <PhotoCarousel
                            urls={(r.photo_paths?.length
                              ? r.photo_paths
                              : [r.photo_path!]
                            )
                              .map((x) => photos[x])
                              .filter(Boolean)}
                          />
                        ) : (
                          <span className="flex aspect-[4/5] w-full items-center justify-center bg-[linear-gradient(160deg,var(--wine-band),var(--wine-card))] font-display text-5xl italic text-blush">
                            {r.first_name[0]}
                            {r.surname[0]}
                          </span>
                        )}
                        <span className="flex min-w-0 flex-1 flex-col gap-1 p-3">
                          <span className="truncate text-base font-bold leading-tight">
                            {fullName(r)}
                          </span>
                          <span className="truncate text-sm text-cream-muted">
                            {[age, r.city || r.country]
                              .filter(Boolean)
                              .join(" · ") ||
                              (r.gender === "male" ? "Man" : "Woman")}
                          </span>
                          <span className="mt-auto pt-1">
                            <StatusPill status={r.status} />
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="flex flex-col gap-3">
                {group.map((r) => {
                  const muted = UNAVAILABLE.has(r.status);
                  const age = ageText(r);
                  const place = [r.city, r.country].filter(Boolean).join(", ");
                  const photo = r.photo_path ? photos[r.photo_path] : undefined;
                  return (
                    <li key={r.id}>
                      <Link
                        href={`/person?id=${r.id}`}
                        className={`card flex items-center gap-3 p-3 active:opacity-80 ${muted ? "muted-card" : ""}`}
                      >
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={photo}
                            alt=""
                            className="h-20 w-20 shrink-0 rounded-2xl object-cover"
                          />
                        ) : (
                          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-cream text-xl font-bold text-wine">
                            {r.first_name[0]}
                            {r.surname[0]}
                          </span>
                        )}
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-lg font-bold">
                              {fullName(r)}
                            </span>
                            <ZodiacBadge dob={r.date_of_birth} />
                          </span>
                          <span className="truncate text-sm text-cream-muted">
                            {[
                              age,
                              place,
                              r.height_cm
                                ? heightText(r.height_cm).split(" · ")[1]
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" · ") ||
                              (r.gender === "male" ? "Man" : "Woman")}
                          </span>
                          <span>
                            <StatusPill status={r.status} />
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ),
      )}
    </Shell>
  );
}

export default function Page() {
  return (
    <AuthGate>
      <PeopleList />
    </AuthGate>
  );
}
