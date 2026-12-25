"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { Shell } from "@/components/Shell";
import { PersonSearch } from "@/components/PersonSearch";
import { CompatCard, CompatPill } from "@/components/CompatCard";
import { compatibility, type CompatFields } from "@/lib/compat";
import { db } from "@/lib/supabase";
import { fullName, type Idea, type Person } from "@/lib/people";
import { GoldDot } from "@/components/GoldDot";
import { RejectPanel } from "./RejectPanel";

type P = Pick<Person, "id" | "surname" | "photo_path" | "status" | "gold"> & CompatFields;

/** Not free to be suggested right now. */
const UNAVAILABLE = new Set<string>(["Dating", "On hold", "Engaged", "Married", "Withdrawn"]);

const FIELDS =
  "id,first_name,surname,gender,status,photo_path,date_of_birth,birth_year,approx_age,country,city,height_cm,religious_level,kosher_level,community,hair,can_relocate,languages,hobbies,pref_age_min,pref_age_max,pref_age_younger,pref_age_older,pref_religious,pref_kosher,pref_community,pref_countries,pref_anywhere,pref_hair,gold,traits,pref_traits,pref_height_min,pref_languages,kids,wants_kids,smokes";

const fetchAll = () =>
  Promise.all([
    db().from("ideas").select("*").order("created_at", { ascending: false }),
    db().from("people").select(FIELDS).order("first_name"),
  ]);

function Ideas() {
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [people, setPeople] = useState<P[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [showArchived, setShowArchived] = useState(false);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<"new" | "potential">("new");
  const [moreSuggestions, setMoreSuggestions] = useState(false);
  const [rejecting, setRejecting] = useState<string | null>(null);

  function apply([{ data: i, error: e1 }, { data: p }]: Awaited<ReturnType<typeof fetchAll>>) {
    if (e1) setError("Couldn't load ideas. Check your signal and reload the page.");
    setIdeas((i as Idea[]) ?? []);
    const list = (p as P[]) ?? [];
    setPeople(list);
    const paths = list.map((x) => x.photo_path).filter((x): x is string => !!x);
    if (paths.length) {
      db()
        .storage.from("photos")
        .createSignedUrls(paths, 60 * 10)
        .then(({ data: signed }) => {
          const map: Record<string, string> = {};
          signed?.forEach((x) => {
            if (x.path && x.signedUrl) map[x.path] = x.signedUrl;
          });
          setPhotos(map);
        });
    }
  }
  const load = () => fetchAll().then(apply);
  useEffect(() => {
    fetchAll().then(apply);
  }, []);

  const byId = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p])), [people]);
  const name = (id: string | null) => (id ? (byId[id] ? fullName(byId[id]) : "Deleted profile") : null);

  // Every pair of an available man and woman not already in an idea, by potential.
  const suggestions = useMemo(() => {
    if (!ideas) return [];
    const tried = new Set(ideas.flatMap((i) => (i.person_a && i.person_b ? [`${i.person_a}|${i.person_b}`, `${i.person_b}|${i.person_a}`] : [])));
    const free = people.filter((p) => !UNAVAILABLE.has(p.status));
    const women = free.filter((p) => p.gender === "female");
    const men = free.filter((p) => p.gender === "male");
    const out: { w: P; m: P; compat: ReturnType<typeof compatibility> }[] = [];
    const today = new Date();
    for (const w of women)
      for (const m of men) {
        if (tried.has(`${w.id}|${m.id}`)) continue;
        const compat = compatibility(w, m, today);
        if (compat.percent != null && compat.percent >= 50) out.push({ w, m, compat });
      }
    return out.sort((x, y) => y.compat.percent! - x.compat.percent! || y.compat.known - x.compat.known);
  }, [people, ideas]);

  async function saveSuggestion(w: string, m: string) {
    const { error } = await db().from("ideas").insert({ person_a: w, person_b: m, note: null });
    if (error) {
      setError("Couldn't save the idea. Check your signal and try again.");
      return;
    }
    load();
  }

  const face = (who: P | undefined, cls: string) => {
    const photo = who?.photo_path ? photos[who.photo_path] : undefined;
    return photo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={photo} alt="" className={`${cls} object-cover`} />
    ) : (
      <span className={`${cls} flex items-center justify-center bg-[linear-gradient(160deg,var(--wine-band),var(--wine-card))] font-display italic text-blush`}>
        {who ? `${who.first_name[0]}${who.surname[0]}` : "?"}
      </span>
    );
  };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!a && !b && !note.trim()) return;
    setBusy(true);
    const { error } = await db().from("ideas").insert({ person_a: a || null, person_b: b || null, note: note.trim() || null });
    setBusy(false);
    if (error) {
      setError("Couldn't save the idea. Check your signal and try again.");
      return;
    }
    setA("");
    setB("");
    setNote("");
    setError(null);
    load();
  }

  async function setArchived(id: string, archived: boolean) {
    await db().from("ideas").update({ archived }).eq("id", id);
    load();
  }

  async function saveRejection(id: string, v: Pick<Idea, "rejected_by" | "reject_reasons" | "reject_note">) {
    const { error } = await db().from("ideas").update({ ...v, archived: true }).eq("id", id);
    if (error) throw error;
    setRejecting(null);
    load();
  }

  async function clearRejection(id: string) {
    await db().from("ideas").update({ rejected_by: null, reject_reasons: null, reject_note: null }).eq("id", id);
    load();
  }

  const potentialOf = (i: Idea) =>
    i.person_a && i.person_b && byId[i.person_a] && byId[i.person_b] && byId[i.person_a].gender !== byId[i.person_b].gender
      ? compatibility(byId[i.person_a], byId[i.person_b])
      : null;
  const shown = (ideas ?? [])
    .filter((i) => i.archived === showArchived)
    .map((i) => ({ ...i, compat: potentialOf(i) }))
    .sort((x, y) => (order === "potential" ? (y.compat?.percent ?? -1) - (x.compat?.percent ?? -1) : 0));

  return (
    <Shell title="Ideas">
      <form onSubmit={add} className="card flex flex-col gap-3 p-4">
        <p className="font-bold">Jot down an idea</p>
        <PersonSearch id="idea-a" label="First person" placeholder="Type a name (optional)" people={people} photos={photos} value={a} onChange={setA} />
        <PersonSearch
          id="idea-b"
          label="Second person"
          placeholder="…and maybe (type a name)"
          // Once the first is chosen, only show people of the other gender.
          people={people.filter((p) => p.id !== a && (!byId[a] || p.gender !== byId[a].gender))}
          photos={photos}
          value={b}
          onChange={setB}
        />
        {byId[a] && byId[b] && <CompatCard compat={compatibility(byId[a], byId[b])} />}
        <textarea id="idea-note" rows={3} className="field" placeholder="e.g. someone from Antwerp for Sarah?" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Note" />
        {error && <p role="alert" className="rounded-lg bg-cream px-3 py-2 font-semibold text-wine">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? "Saving…" : "Save idea"}
        </button>
      </form>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{showArchived ? "Archived" : "Current ideas"}</h2>
        <select id="idea-order" aria-label="Order" className="field !min-h-10 w-auto !py-1 text-sm" value={order} onChange={(e) => setOrder(e.target.value as typeof order)}>
          <option value="new">Newest first</option>
          <option value="potential">Highest potential</option>
        </select>
      </div>
      <div className="-mt-2 flex justify-end">
        <button type="button" className="text-cream-muted underline underline-offset-4" onClick={() => setShowArchived((s) => !s)}>
          {showArchived ? "Show current" : "Show archived"}
        </button>
      </div>
      {!ideas && <p className="text-cream-muted">Loading…</p>}
      {ideas && shown.length === 0 && <p className="text-cream-muted">{showArchived ? "Nothing archived yet." : "No ideas yet. Your first one goes in the box above."}</p>}
      <ul className="flex flex-col gap-3">
        {shown.map((i) => (
          <li key={i.id} className="card flex flex-col gap-2 p-4">
            {i.person_a || i.person_b ? (
              <div className="flex items-start gap-2">
                {[i.person_a, i.person_b].filter(Boolean).map((pid, k) => {
                  const who = byId[pid!];
                  const photo = who?.photo_path ? photos[who.photo_path] : undefined;
                  const face = photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt="" className="aspect-[4/5] w-full rounded-xl object-cover" />
                  ) : (
                    <span className="flex aspect-[4/5] w-full items-center justify-center rounded-xl bg-[linear-gradient(160deg,var(--wine-band),var(--wine-card))] font-display text-3xl italic text-blush">
                      {who ? `${who.first_name[0]}${who.surname[0]}` : "?"}
                    </span>
                  );
                  return (
                    <div key={pid} className="contents">
                      {k > 0 && (
                        <span aria-hidden="true" className="self-center pb-6 font-display text-3xl italic text-blush">
                          &amp;
                        </span>
                      )}
                      {who ? (
                        <Link href={`/person?id=${pid}`} className="flex w-[42%] min-w-0 max-w-40 flex-col gap-1 active:opacity-80">
                          {face}
                          <span className="flex items-center justify-center font-bold">
                            <span className="truncate">{name(pid)}</span>
                            <GoldDot on={who.gold} />
                          </span>
                        </Link>
                      ) : (
                        <div className="flex w-[42%] min-w-0 max-w-40 flex-col gap-1 opacity-60">
                          {face}
                          <span className="truncate text-center font-bold">{name(pid)}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-lg font-bold">Idea</p>
            )}
            {i.compat && <CompatPill compat={i.compat} />}
            {i.note && <p className="whitespace-pre-wrap">{i.note}</p>}
            {i.rejected_by && rejecting !== i.id && (
              <div className="flex flex-col gap-1 rounded-xl bg-[color-mix(in_srgb,var(--wine-band)_70%,transparent)] p-3 text-sm">
                <span className="font-bold">
                  Didn&apos;t go ahead ·{" "}
                  {i.rejected_by === "both"
                    ? "both said no"
                    : `${(i.rejected_by === "a" ? byId[i.person_a ?? ""] : byId[i.person_b ?? ""])?.first_name ?? "They"} said no`}
                </span>
                {i.reject_reasons?.length ? <span>{i.reject_reasons.join(" · ")}</span> : null}
                {i.reject_note && <span className="whitespace-pre-wrap text-cream-muted">“{i.reject_note}”</span>}
                <span className="flex gap-4 text-cream-muted">
                  <button type="button" className="min-h-10 underline underline-offset-4" onClick={() => setRejecting(i.id)}>
                    Edit
                  </button>
                  <button type="button" className="min-h-10 underline underline-offset-4" onClick={() => clearRejection(i.id)}>
                    Clear
                  </button>
                </span>
              </div>
            )}
            {rejecting === i.id && i.person_a && i.person_b && (
              <RejectPanel
                ideaId={i.id}
                nameA={byId[i.person_a]?.first_name ?? "First"}
                nameB={byId[i.person_b]?.first_name ?? "Second"}
                initial={i}
                onSave={(v) => saveRejection(i.id, v)}
                onCancel={() => setRejecting(null)}
              />
            )}
            <div className="flex items-center justify-between gap-3 text-sm text-cream-muted">
              <span>{new Date(i.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
              <span className="flex gap-4">
                {i.person_a && i.person_b && !i.rejected_by && rejecting !== i.id && (
                  <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setRejecting(i.id)}>
                    Didn&apos;t go ahead
                  </button>
                )}
                <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setArchived(i.id, !i.archived)}>
                  {i.archived ? "Restore" : "Archive"}
                </button>
              </span>
            </div>
          </li>
        ))}
      </ul>

      {!showArchived && suggestions.length > 0 && (
        <section className="card flex flex-col gap-3 p-4" aria-label="Suggested matches">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-2xl italic text-blush">Suggested matches</h2>
            <p className="text-sm text-cream-muted">Pairs the app found that aren&apos;t in your ideas yet, with the most potential first.</p>
          </div>
          <ul className="flex flex-col gap-4">
            {suggestions.slice(0, moreSuggestions ? 15 : 3).map(({ w, m, compat }) => (
              <li key={`${w.id}-${m.id}`} className="flex flex-col gap-2 border-t border-wine-line pt-3 first:border-0 first:pt-0">
                <div className="flex items-center gap-3">
                  {[w, m].map((x, k) => (
                    <Link key={x.id} href={`/person?id=${x.id}`} className="flex min-w-0 flex-1 items-center gap-2 active:opacity-80">
                      {k === 1 && (
                        <span aria-hidden="true" className="font-display text-xl italic text-blush">
                          &amp;
                        </span>
                      )}
                      {face(x, "h-14 w-12 shrink-0 rounded-lg text-sm")}
                      <span className="truncate text-sm font-bold">{fullName(x)}</span>
                    </Link>
                  ))}
                </div>
                <CompatPill compat={compat} />
                <button type="button" className="btn-ghost !min-h-11 self-start text-sm" onClick={() => saveSuggestion(w.id, m.id)}>
                  Save as idea
                </button>
              </li>
            ))}
          </ul>
          {suggestions.length > 3 && (
            <button type="button" className="self-start text-sm text-cream-muted underline underline-offset-4" onClick={() => setMoreSuggestions((v) => !v)}>
              {moreSuggestions ? "Show fewer" : `Show more (${Math.min(15, suggestions.length) - 3})`}
            </button>
          )}
        </section>
      )}

    </Shell>
  );
}

export default function Page() {
  return (
    <AuthGate>
      <Ideas />
    </AuthGate>
  );
}
