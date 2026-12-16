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

type P = Pick<Person, "id" | "surname" | "photo_path"> & CompatFields;

const FIELDS =
  "id,first_name,surname,gender,photo_path,date_of_birth,birth_year,approx_age,country,city,height_cm,religious_level,kosher_level,community,hair,can_relocate,languages,hobbies,pref_age_min,pref_age_max,pref_age_younger,pref_age_older,pref_religious,pref_kosher,pref_community,pref_countries,pref_anywhere,pref_hair";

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

  const shown = (ideas ?? []).filter((i) => i.archived === showArchived);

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

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">{showArchived ? "Archived" : "Current ideas"}</h2>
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
                          <span className="truncate text-center font-bold">{name(pid)}</span>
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
            {i.person_a && i.person_b && byId[i.person_a] && byId[i.person_b] && byId[i.person_a].gender !== byId[i.person_b].gender && (
              <CompatPill compat={compatibility(byId[i.person_a], byId[i.person_b])} />
            )}
            {i.note && <p className="whitespace-pre-wrap">{i.note}</p>}
            <div className="flex items-center justify-between text-sm text-cream-muted">
              <span>{new Date(i.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
              <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setArchived(i.id, !i.archived)}>
                {i.archived ? "Restore" : "Archive"}
              </button>
            </div>
          </li>
        ))}
      </ul>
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
