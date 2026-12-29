"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { StatusPill } from "@/components/StatusPill";
import { db } from "@/lib/supabase";
import { prepareJpeg } from "@/lib/photo";
import { PhotoCropper } from "@/components/PhotoCropper";
import { PossibleMatches } from "./PossibleMatches";
import { UpdateLinkCard } from "./UpdateLinkCard";
import { ShareProfileCard } from "./ShareProfileCard";
import { useSettings } from "@/lib/settings";
import { ZodiacBadge } from "@/components/ZodiacBadge";
import { GoldDot } from "@/components/GoldDot";
import { RejectionHistory } from "./RejectionHistory";
import { AgeGap, ChipPicker, Field, PickList, LevelSlider, Section } from "@/components/FormBits";
import { AboutExtras, HobbyFields, LookingExtras, OriginsField, WorkFields } from "@/components/ProfileExtras";
import {
  COMMUNITIES,
  COUNTRIES,
  KOSHER_LABELS,
  RELIGIOUS_LABELS,
  communityText,
  cleanInstagram,
  instagramUrl,
  linkedinUrl,
  STATUSES,
  ageOf,
  ageText,
  cleanTraits,
  cmToFtIn,
  hairText,
  kidsText,
  languagesText,
  WANTS_KIDS_LABELS,
  ftInToCm,
  fullName,
  phoneDigits,
  type Person,
} from "@/lib/people";

type Draft = Omit<Person, "id" | "created_at" | "updated_at">;
type Photo = { path?: string; blob?: Blob; url: string };
const MAX_PHOTOS = 6;

const EMPTY: Draft = {
  first_name: "",
  surname: "",
  gender: "female",
  date_of_birth: null,
  birth_year: null,
  approx_age: null,
  country: null,
  city: null,
  area: null,
  height_cm: null,
  religious_level: null,
  kosher_level: null,
  community: null,
  status: "Available",
  phone: null,
  email: null,
  instagram: null,
  linkedin: null,
  pref_age_min: null,
  pref_age_max: null,
  pref_age_younger: null,
  pref_age_older: null,
  pref_hair: null,
  looks_importance: null,
  pref_traits: null,
  pref_height_min: null,
  pref_languages: null,
  turn_ons: null,
  turn_offs: null,
  missed_before: null,
  birthplace: null,
  nationality: null,
  kids: null,
  wants_kids: null,
  smokes: null,
  gold: false,
  occupation: null,
  education: null,
  career_history: null,
  hobbies: null,
  hobbies_more: null,
  traits: null,
  languages: null,
  origins: null,
  can_relocate: null,
  hair: null,
  pref_religious: null,
  pref_kosher: null,
  pref_community: null,
  pref_countries: null,
  pref_anywhere: false,
  contact_who: null,
  contact_name: null,
  contact_phone: null,
  contact_email: null,
  description: null,
  looking_for: null,
  private_notes: null,
  for_liora: null,
  photo_path: null,
  photo_paths: null,
  edit_token: null,
  edit_token_at: null,
};


function ContactButtons({ phone, email }: { phone: string | null; email: string | null }) {
  if (!phone && !email) return null;
  const d = phone ? phoneDigits(phone) : "";
  return (
    <div className="flex flex-wrap gap-2">
      {phone && (
        <>
          <a href={`tel:+${d}`} className="btn-ghost flex items-center">Call</a>
          <a href={`https://wa.me/${d}`} target="_blank" rel="noreferrer" className="btn-ghost flex items-center">WhatsApp</a>
        </>
      )}
      {email && <a href={`mailto:${email}`} className="btn-ghost flex items-center">Email</a>}
    </div>
  );
}

function SocialButtons({ instagram, linkedin }: { instagram: string | null; linkedin: string | null }) {
  if (!instagram && !linkedin) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {instagram && (
        <a href={instagramUrl(instagram)} target="_blank" rel="noreferrer" className="btn-ghost flex items-center gap-2">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
          </svg>
          Instagram
        </a>
      )}
      {linkedin && (
        <a href={linkedinUrl(linkedin)} target="_blank" rel="noreferrer" className="btn-ghost flex items-center gap-2">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="currentColor">
            <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm7 0h3.8v1.6h.06c.53-1 1.84-2.06 3.79-2.06 4.05 0 4.8 2.67 4.8 6.13V21h-4v-5.1c0-1.22-.02-2.78-1.7-2.78-1.7 0-1.96 1.33-1.96 2.7V21H10V9.5Z" />
          </svg>
          LinkedIn
        </a>
      )}
    </div>
  );
}

export function PersonForm() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("id");
  const isNew = !id;

  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [loaded, setLoaded] = useState(isNew);
  const [cities, setCities] = useState<string[]>([]);
  // Photos in display order (main first). Existing ones have a path; new ones a blob waiting to upload.
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [removedPaths, setRemovedPaths] = useState<string[]>([]);
  // Photos waiting to be cropped, one at a time. replace = which existing photo a re-crop replaces.
  const [cropQueue, setCropQueue] = useState<{ source: Blob; replace?: number }[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [ageMode, setAgeMode] = useState<"dob" | "year" | "approx">("dob");
  const { settings } = useSettings();
  const [touchedCountry, setTouchedCountry] = useState(false);
  // New people start with her default country (until she picks another).
  const country = isNew && draft.country === null && !touchedCountry ? settings.default_country : draft.country;

  useEffect(() => {
    (async () => {
      const { data: c } = await db().from("people").select("city").not("city", "is", null);
      setCities([...new Set((c ?? []).map((r: { city: string }) => r.city))].sort());
      if (!id) return;
      const { data, error } = await db().from("people").select("*").eq("id", id).single();
      if (error || !data) {
        setMessage({ kind: "error", text: "Couldn't load this person. They may have been deleted." });
        setLoaded(true);
        return;
      }
      const p = data as Person;
      setDraft(p);
      setAgeMode(p.date_of_birth ? "dob" : p.birth_year ? "year" : p.approx_age ? "approx" : "dob");
      const paths = p.photo_paths?.length ? p.photo_paths : p.photo_path ? [p.photo_path] : [];
      if (paths.length) {
        const { data: signed } = await db().storage.from("photos").createSignedUrls(paths, 60 * 10);
        const byPath = new Map((signed ?? []).map((x) => [x.path, x.signedUrl]));
        setPhotos(paths.map((path) => ({ path, url: byPath.get(path) ?? "" })).filter((x) => x.url));
      }
      setLoaded(true);
    })();
  }, [id]);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setDuplicate(null);
  }
  const text = (key: keyof Draft) => ({
    value: (draft[key] as string | null) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      set(key, (e.target.value === "" ? null : e.target.value) as never),
  });
  const num = (v: string) => (v === "" ? null : Number(v));

  async function onPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    const room = MAX_PHOTOS - photos.length - cropQueue.filter((q) => q.replace === undefined).length;
    if (room <= 0) {
      setMessage({ kind: "error", text: `Up to ${MAX_PHOTOS} photos per person. Remove one to add another.` });
      return;
    }
    const ready: { source: Blob }[] = [];
    for (const file of files.slice(0, room)) {
      try {
        // Turn iPhone photos into an upright JPEG first (location data removed), then crop.
        ready.push({ source: await prepareJpeg(file, 2400, 0.9) });
      } catch {
        setMessage({ kind: "error", text: "One photo couldn't be read. Try a JPEG or PNG, or a screenshot of it." });
      }
    }
    setCropQueue((q) => [...q, ...ready]);
    if (files.length > room) setMessage({ kind: "error", text: `Only ${room} more could be added (up to ${MAX_PHOTOS} per person).` });
  }

  async function recrop(i: number) {
    const p = photos[i];
    try {
      const source = p.blob ?? (await (await fetch(p.url)).blob());
      setCropQueue((q) => [...q, { source, replace: i }]);
    } catch {
      setMessage({ kind: "error", text: "Couldn't open that photo to crop. Check your signal and try again." });
    }
  }

  function cropped(blob: Blob) {
    const job = cropQueue[0];
    const photo: Photo = { blob, url: URL.createObjectURL(blob) };
    if (job.replace !== undefined) {
      const old = photos[job.replace];
      if (old?.path) setRemovedPaths((r) => [...r, old.path!]);
      setPhotos((list) => list.map((x, k) => (k === job.replace ? photo : x)));
      setMessage({ kind: "ok", text: "Photo cropped. Tap Save to keep it." });
    } else {
      setPhotos((list) => [...list, photo]);
      setMessage({ kind: "ok", text: "Photo added. Tap Save to keep it." });
    }
    setCropQueue((q) => q.slice(1));
  }

  function removePhoto(i: number) {
    const p = photos[i];
    if (p.path) setRemovedPaths((r) => [...r, p.path!]);
    setPhotos((list) => list.filter((_, k) => k !== i));
    setMessage({ kind: "ok", text: "Photo removed. Tap Save to confirm." });
  }

  function makeMain(i: number) {
    setPhotos((list) => [list[i], ...list.filter((_, k) => k !== i)]);
    setMessage({ kind: "ok", text: "Main photo changed. Tap Save to keep it." });
  }

  async function save(force = false) {
    setMessage(null);
    if (!draft.first_name?.trim() || !draft.surname?.trim()) {
      setMessage({ kind: "error", text: "First name and surname are needed before saving." });
      return;
    }
    setSaving(true);
    try {
      if (isNew && !force) {
        const { data: same } = await db()
          .from("people")
          .select("id,first_name,surname,date_of_birth,birth_year,approx_age")
          .ilike("first_name", draft.first_name.trim())
          .ilike("surname", draft.surname.trim());
        if (same && same.length) {
          const p = same[0] as Person;
          const age = ageText(p);
          setDuplicate(`${fullName(p)}${age ? `, age ${age},` : ""} is already in your list.`);
          setSaving(false);
          return;
        }
      }
      // The update link is managed by its own card, never by Save.
      const { edit_token: _t, edit_token_at: _a, ...rest } = draft;
      void _t;
      void _a;
      const clean: Omit<Draft, "edit_token" | "edit_token_at"> = {
        ...rest,
        country,
        first_name: draft.first_name.trim(),
        surname: draft.surname.trim(),
        city: draft.city?.trim() || null,
        date_of_birth: ageMode === "dob" ? draft.date_of_birth : null,
        birth_year: ageMode === "year" ? draft.birth_year : null,
        approx_age: ageMode === "approx" ? draft.approx_age : null,
        occupation: draft.occupation?.trim() || null,
        education: draft.education?.trim() || null,
        career_history: draft.career_history?.trim() || null,
        hobbies_more: draft.hobbies_more?.trim() || null,
        origins: draft.origins?.trim() || null,
        birthplace: draft.birthplace?.trim() || null,
        nationality: draft.nationality?.trim() || null,
        turn_ons: draft.turn_ons?.trim() || null,
        turn_offs: draft.turn_offs?.trim() || null,
        missed_before: draft.missed_before?.trim() || null,
        for_liora: draft.for_liora?.trim() || null,
        pref_height_min: draft.pref_height_min != null && draft.pref_height_min >= 120 && draft.pref_height_min <= 220 ? Math.round(draft.pref_height_min) : null,
        pref_languages: draft.pref_languages?.length ? draft.pref_languages : null,
        traits: cleanTraits(draft.traits),
        pref_traits: cleanTraits(draft.pref_traits),
        languages: draft.languages?.filter((l) => l.name.trim()).map((l) => ({ ...l, name: l.name.trim() })) || null,
      };
      if (!clean.languages?.length) clean.languages = null;
      // Once an age gap is set, the old fixed range is no longer needed.
      if (clean.pref_age_younger != null || clean.pref_age_older != null) {
        clean.pref_age_min = null;
        clean.pref_age_max = null;
      }
      let personId = id;
      if (isNew) {
        const { data, error } = await db().from("people").insert(clean).select("id").single();
        if (error) throw error;
        personId = data.id;
      } else {
        const { error } = await db().from("people").update(clean).eq("id", id);
        if (error) throw error;
      }
      if (personId && (removedPaths.length || photos.some((p) => p.blob) || photos.map((p) => p.path).join() !== (draft.photo_paths ?? []).join())) {
        const { data: u } = await db().auth.getUser();
        const finalPhotos: Photo[] = [];
        for (const [i, p] of photos.entries()) {
          if (p.path) {
            finalPhotos.push(p);
            continue;
          }
          const path = `${u.user?.id}/${personId}-${Date.now()}-${i}.jpg`;
          const { error: upErr } = await db().storage.from("photos").upload(path, p.blob!, { contentType: "image/jpeg" });
          if (upErr) throw upErr;
          finalPhotos.push({ path, url: p.url });
        }
        const paths = finalPhotos.map((p) => p.path!);
        const { error: phErr } = await db().from("people").update({ photo_paths: paths, photo_path: paths[0] ?? null }).eq("id", personId);
        if (phErr) throw phErr;
        if (removedPaths.length) await db().storage.from("photos").remove(removedPaths);
        setRemovedPaths([]);
        setPhotos(finalPhotos);
        setDraft((d) => ({ ...d, photo_paths: paths, photo_path: paths[0] ?? null }));
      }
      if (isNew) {
        router.replace(`/person?id=${personId}`);
      }
      setMessage({ kind: "ok", text: "Saved." });
    } catch (err) {
      // Show the database's own reason too, so a setup problem can be told apart from a lost signal.
      const detail = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
      setMessage({
        kind: "error",
        text: `Couldn't save. Check your signal and tap Save again; nothing you typed has been lost.${detail ? ` (Details: ${detail})` : ""}`,
      });
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id) return;
    setSaving(true);
    const allPaths = [...new Set([...(draft.photo_paths ?? []), ...(draft.photo_path ? [draft.photo_path] : []), ...removedPaths])];
    if (allPaths.length) await db().storage.from("photos").remove(allPaths);
    const { error } = await db().from("people").delete().eq("id", id);
    setSaving(false);
    if (error) {
      setMessage({ kind: "error", text: "Couldn't delete. Check your signal and try again." });
      return;
    }
    router.replace("/");
  }

  const ft = draft.height_cm ? cmToFtIn(draft.height_cm) : null;

  if (!loaded) {
    return (
      <Shell title="Loading…" back={{ href: "/", label: "People" }}>
        <p className="text-cream-muted">Loading…</p>
      </Shell>
    );
  }

  return (
    <Shell
      title={isNew ? "Add a person" : fullName(draft) || "Person"}
      titleAfter={!isNew ? <GoldDot on={draft.gold} className="!h-3.5 !w-3.5 -translate-y-0.5" /> : null}
      back={{ href: "/", label: "People" }}
    >
      {cropQueue[0] && (
        <PhotoCropper
          source={cropQueue[0].source}
          step={cropQueue.length > 1 ? `· ${cropQueue.length} left` : undefined}
          onDone={cropped}
          onCancel={() => setCropQueue((q) => q.slice(1))}
        />
      )}
      {!isNew && photos.length > 1 && (
        <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1" aria-label="Photos">
          {photos.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.path ?? p.url} src={p.url} alt={`Photo ${i + 1} of ${photos.length}`} className="h-72 w-[78%] shrink-0 snap-center rounded-2xl object-cover" />
          ))}
        </div>
      )}
      {!isNew && (
        <div className="card flex flex-col gap-3 p-4">
          <div className="flex items-center gap-3">
            {photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photos[0].url} alt="" className="h-32 w-28 shrink-0 rounded-2xl object-cover" />
            ) : null}
            <div className="flex flex-col items-start gap-1">
              <StatusPill status={draft.status} />
              <ZodiacBadge dob={draft.date_of_birth} size="lg" />
              <span className="text-cream-muted">{[ageText(draft) && `Age ${ageText(draft)}`, draft.city].filter(Boolean).join(" · ")}</span>
              {draft.occupation && <span className="text-sm">{draft.occupation}</span>}
              {(draft.religious_level || draft.kosher_level || draft.community?.length) ? (
                <span className="text-sm text-cream-muted">
                  {[draft.religious_level && RELIGIOUS_LABELS[draft.religious_level], draft.kosher_level && KOSHER_LABELS[draft.kosher_level], communityText(draft.community)].filter(Boolean).join(" · ")}
                </span>
              ) : null}
            </div>
          </div>
          {(draft.contact_who || draft.contact_phone || draft.phone || draft.contact_email || draft.email) && (<div className="flex flex-col gap-1">
            <span className="text-sm text-cream-muted">
              Main contact
              {draft.contact_who
                ? `: ${draft.contact_who === "other" ? draft.contact_name || "other" : draft.contact_who}${draft.contact_who !== "other" && draft.contact_name ? ` (${draft.contact_name})` : ""}`
                : ""}
            </span>
            <ContactButtons phone={draft.contact_phone || draft.phone} email={draft.contact_email || draft.email} />
          </div>)}
          {(draft.traits?.length || draft.education || draft.hobbies?.length || draft.languages?.length || draft.origins || draft.hair || draft.can_relocate || draft.kids != null || draft.wants_kids || draft.smokes != null || draft.birthplace || draft.nationality) ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              {[
                ["Top traits", draft.traits?.map((t, i) => `${i + 1}. ${t}`).join("  ")],
                ["Born in", draft.birthplace],
                ["Nationality", draft.nationality],
                ["Studied", draft.education],
                ["Hobbies", draft.hobbies?.join(", ")],
                ["Languages", languagesText(draft.languages)],
                ["Origins", draft.origins],
                ["Hair", hairText(draft.hair)],
                ["Could move", draft.can_relocate ? { yes: "Yes", maybe: "Maybe", no: "No" }[draft.can_relocate] : ""],
                ["Children", kidsText(draft.kids)],
                ["Wants children", draft.wants_kids ? WANTS_KIDS_LABELS[draft.wants_kids] : ""],
                ["Smokes", draft.smokes == null ? "" : draft.smokes ? "Yes" : "No"],
                ["Looking for", draft.pref_traits?.map((t, i) => `${i + 1}. ${t}`).join("  ")],
                ["Min. height", draft.pref_height_min ? `${draft.pref_height_min} cm` : ""],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-cream-muted">{k}</dt>
                    <dd className="break-words">{v}</dd>
                  </div>
                ))}
            </dl>
          ) : null}
          <SocialButtons instagram={draft.instagram} linkedin={draft.linkedin} />
        </div>
      )}

      {!isNew && id && <ShareProfileCard person={{ ...draft, id }} />}

      {!isNew && id && <RejectionHistory personId={id} firstName={draft.first_name} />}

      {!isNew && id && <PossibleMatches me={{ ...draft, id }} />}

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Section title="Basics" open>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name *">
              <input id="first_name" className="field" required autoCapitalize="words" {...text("first_name")} />
            </Field>
            <Field label="Surname *">
              <input id="surname" className="field" required autoCapitalize="words" {...text("surname")} />
            </Field>
          </div>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-semibold text-cream">Gender *</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["female", "male"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => set("gender", g)}
                  aria-pressed={draft.gender === g}
                  className={`min-h-12 rounded-xl border-2 font-bold ${draft.gender === g ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
                >
                  {g === "female" ? "Female" : "Male"}
                </button>
              ))}
            </div>
          </fieldset>
          <Field label="Status">
            <select id="status" className="field" value={draft.status} onChange={(e) => set("status", e.target.value as Draft["status"])}>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <button
            type="button"
            role="switch"
            aria-checked={draft.gold}
            onClick={() => set("gold", !draft.gold)}
            className={`flex min-h-14 items-center justify-between gap-3 rounded-xl border-2 px-4 text-left ${draft.gold ? "border-[#e2b341]" : "border-wine-line"}`}
          >
            <span className="flex flex-col">
              <span className="flex items-center font-bold">
                Gold
                <GoldDot on className={draft.gold ? "" : "opacity-40"} />
              </span>
              <span className="text-sm text-cream-muted">Private to you. Never shown on forms, shared profiles or links.</span>
            </span>
            <span
              aria-hidden="true"
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${draft.gold ? "bg-[#e2b341]" : "bg-wine-line"}`}
            >
              <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-cream shadow transition-all ${draft.gold ? "left-[22px]" : "left-0.5"}`} />
            </span>
          </button>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-cream">Age</legend>
            <div className="grid grid-cols-3 gap-2 text-sm">
              {(
                [
                  ["dob", "Date of birth"],
                  ["year", "Year of birth"],
                  ["approx", "Roughly"],
                ] as const
              ).map(([m, l]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setAgeMode(m)}
                  aria-pressed={ageMode === m}
                  className={`min-h-11 rounded-xl border-2 font-semibold ${ageMode === m ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
                >
                  {l}
                </button>
              ))}
            </div>
            {ageMode === "dob" && <input id="dob" type="date" className="field" data-empty={!draft.date_of_birth} {...text("date_of_birth")} aria-label="Date of birth" />}
            {ageMode === "year" && (
              <input id="birth_year" type="number" inputMode="numeric" placeholder="e.g. 1999" className="field" value={draft.birth_year ?? ""} onChange={(e) => set("birth_year", num(e.target.value))} aria-label="Year of birth" />
            )}
            {ageMode === "approx" && (
              <input id="approx_age" type="number" inputMode="numeric" placeholder="e.g. 27" className="field" value={draft.approx_age ?? ""} onChange={(e) => set("approx_age", num(e.target.value))} aria-label="Approximate age" />
            )}
            {ageText({
              date_of_birth: ageMode === "dob" ? draft.date_of_birth : null,
              birth_year: ageMode === "year" ? draft.birth_year : null,
              approx_age: ageMode === "approx" ? draft.approx_age : null,
            }) && (
              <span className="text-sm text-cream-muted">
                Age now:{" "}
                {ageText({
                  date_of_birth: ageMode === "dob" ? draft.date_of_birth : null,
                  birth_year: ageMode === "year" ? draft.birth_year : null,
                  approx_age: ageMode === "approx" ? draft.approx_age : null,
                })}
                {ageMode !== "dob" ? " (approximate)" : ""}
              </span>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-cream">Height</legend>
            <div className="grid grid-cols-3 gap-2">
              <input id="height_cm" type="number" inputMode="numeric" placeholder="cm" className="field" value={draft.height_cm ?? ""} onChange={(e) => set("height_cm", num(e.target.value))} aria-label="Height in cm" />
              <input
                id="height_ft"
                type="number"
                inputMode="numeric"
                placeholder="ft"
                className="field"
                value={ft?.ft ?? ""}
                onChange={(e) => {
                  const f = Number(e.target.value || 0);
                  set("height_cm", f ? ftInToCm(f, ft?.inch ?? 0) : null);
                }}
                aria-label="Height feet"
              />
              <input
                id="height_in"
                type="number"
                inputMode="numeric"
                placeholder="in"
                className="field"
                value={ft?.inch ?? ""}
                onChange={(e) => set("height_cm", ftInToCm(ft?.ft ?? 5, Number(e.target.value || 0)))}
                aria-label="Height inches"
              />
            </div>
            {ft && (
              <span className="text-sm text-cream-muted">
                {draft.height_cm} cm = {ft.ft}ft {ft.inch}in
              </span>
            )}
          </fieldset>

          <Field label="Country">
            <select
              id="country"
              className="field"
              value={country ?? ""}
              onChange={(e) => {
                setTouchedCountry(true);
                set("country", e.target.value || null);
              }}
            >
              <option value="">Not set</option>
              {COUNTRIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="City" hint={cities.length ? "Pick from the list where you can, to keep spellings the same." : undefined}>
            <input id="city" className="field" list="city-list" autoCapitalize="words" {...text("city")} />
            <datalist id="city-list">
              {cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Area or neighbourhood">
            <input id="area" className="field" {...text("area")} />
          </Field>

          <LevelSlider
            id="religious_level"
            label="Religious level"
            labels={RELIGIOUS_LABELS}
            value={draft.religious_level}
            onChange={(v) => set("religious_level", v)}
          />
          <LevelSlider
            id="kosher_level"
            label="Kosher"
            labels={KOSHER_LABELS}
            value={draft.kosher_level}
            onChange={(v) => set("kosher_level", v)}
          />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-cream">Jewish community (tick all that apply)</legend>
            <div className="grid grid-cols-2 gap-2">
              {COMMUNITIES.map((c) => {
                const on = draft.community?.includes(c.key) ?? false;
                return (
                  <label
                    key={c.key}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 font-semibold ${on ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
                  >
                    <input
                      id={`community-${c.key}`}
                      type="checkbox"
                      className="h-5 w-5 accent-wine"
                      checked={on}
                      onChange={(e) => {
                        const cur = new Set(draft.community ?? []);
                        if (e.target.checked) cur.add(c.key);
                        else cur.delete(c.key);
                        const next = COMMUNITIES.map((x) => x.key).filter((k) => cur.has(k));
                        set("community", next.length ? next : null);
                      }}
                    />
                    {c.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <OriginsField v={draft} set={set} />
        </Section>

        <Section title="Contact and social" open={isNew}>
          <Field label="Who to contact">
            <select id="contact_who" className="field" {...text("contact_who")}>
              <option value="">Not set</option>
              <option value="single">The single</option>
              <option value="mother">Mother</option>
              <option value="father">Father</option>
              <option value="other">Other</option>
            </select>
          </Field>
          <Field label="Their name">
            <input id="contact_name" className="field" {...text("contact_name")} />
          </Field>
          <Field label="Their phone" hint="With country code, e.g. +44 7700 900000">
            <input id="contact_phone" type="tel" className="field" {...text("contact_phone")} />
          </Field>
          <Field label="Their email">
            <input id="contact_email" type="email" className="field" {...text("contact_email")} />
          </Field>
          <Field label="The single's own phone">
            <input id="phone" type="tel" className="field" {...text("phone")} />
          </Field>
          <Field label="The single's own email">
            <input id="email" type="email" className="field" {...text("email")} />
          </Field>
          <Field label="Instagram" hint="Their handle, e.g. @sarah.cohen, or paste their profile link.">
            <input
              id="instagram"
              className="field"
              autoCapitalize="none"
              autoCorrect="off"
              inputMode="url"
              value={draft.instagram ? `@${draft.instagram}` : ""}
              onChange={(e) => set("instagram", cleanInstagram(e.target.value) || null)}
            />
          </Field>
          <Field label="LinkedIn" hint="Paste their profile link from the LinkedIn app (Share profile, then Copy link).">
            <input id="linkedin" className="field" autoCapitalize="none" autoCorrect="off" inputMode="url" {...text("linkedin")} />
          </Field>
        </Section>

        <Section title="About">
          <AboutExtras v={draft} set={set} />
          <Field label="Short description">
            <textarea id="description" rows={4} className="field" {...text("description")} />
          </Field>
        </Section>

        <Section title="Work and studies">
          <WorkFields v={draft} set={set} />
        </Section>

        <Section title="Hobbies">
          <HobbyFields v={draft} set={set} />
        </Section>

        <Section title="Looking for">
          <p className="text-sm text-cream-muted">
            Tick what they&apos;d be happy with. These choices drive the Possible matches list below.
          </p>
          <AgeGap
            younger={draft.pref_age_younger}
            older={draft.pref_age_older}
            ownAge={
              ageOf({
                date_of_birth: ageMode === "dob" ? draft.date_of_birth : null,
                birth_year: ageMode === "year" ? draft.birth_year : null,
                approx_age: ageMode === "approx" ? draft.approx_age : null,
              })?.age ?? null
            }
            onChange={(y, o) => {
              set("pref_age_younger", y);
              set("pref_age_older", o);
            }}
          />
          {draft.pref_age_younger == null && draft.pref_age_older == null && (draft.pref_age_min != null || draft.pref_age_max != null) && (
            <p className="text-sm text-cream-muted">
              Saved earlier as ages {draft.pref_age_min ?? "any"} to {draft.pref_age_max ?? "any"}. Set a gap above to replace it.
            </p>
          )}
          <ChipPicker
            legend="Religious level"
            options={Object.entries(RELIGIOUS_LABELS).map(([v, l]) => ({ value: Number(v), label: l }))}
            value={draft.pref_religious}
            onChange={(v) => set("pref_religious", v)}
          />
          <ChipPicker
            legend="Kosher"
            options={Object.entries(KOSHER_LABELS).map(([v, l]) => ({ value: Number(v), label: l }))}
            value={draft.pref_kosher}
            onChange={(v) => set("pref_kosher", v)}
          />
          <ChipPicker
            legend="Jewish community"
            options={COMMUNITIES.map((c) => ({ value: c.key as string, label: c.label }))}
            value={draft.pref_community}
            onChange={(v) => set("pref_community", v)}
          />
          <LookingExtras v={draft} set={set} />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-cream">Location</legend>
            <button
              type="button"
              aria-pressed={draft.pref_anywhere}
              onClick={() => set("pref_anywhere", !draft.pref_anywhere)}
              className={`min-h-12 rounded-xl border-2 px-4 text-left font-semibold ${draft.pref_anywhere ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
            >
              {draft.pref_anywhere ? "✓ " : ""}Open to anywhere
            </button>
            {!draft.pref_anywhere && (
              <PickList
                id="pref_countries"
                legend="Or only these countries"
                options={COUNTRIES.filter((c) => c !== "Other")}
                value={draft.pref_countries}
                onChange={(v) => set("pref_countries", v)}
                addLabel="Add a country"
              />
            )}
          </fieldset>
          <Field label="Anything else they're looking for" hint="Must-haves, dealbreakers, personality. Not used for matching.">
            <textarea id="looking_for" rows={4} className="field" {...text("looking_for")} />
          </Field>
        </Section>

        <Section title={`Photos${photos.length ? ` (${photos.length})` : ""}`}>
          {photos.length > 0 && (
            <ul className="grid grid-cols-2 gap-3">
              {photos.map((p, i) => (
                <li key={p.path ?? p.url} className="flex flex-col gap-2">
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={`Photo ${i + 1}`} className="aspect-[4/5] w-full rounded-xl object-cover" />
                    {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-cream px-2.5 py-0.5 text-xs font-bold text-wine">Main</span>}
                    {p.blob && <span className="absolute right-2 top-2 rounded-full bg-wine px-2.5 py-0.5 text-xs font-bold text-cream">Not saved yet</span>}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => recrop(i)} className="min-h-10 rounded-lg border border-wine-line text-sm font-semibold">
                      Crop
                    </button>
                    <button type="button" onClick={() => removePhoto(i)} className="min-h-10 rounded-lg border border-wine-line text-sm font-semibold text-cream-muted">
                      Remove
                    </button>
                    {i > 0 && (
                      <button type="button" onClick={() => makeMain(i)} className="col-span-2 min-h-10 rounded-lg border border-wine-line text-sm font-semibold">
                        Make main
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {photos.length < MAX_PHOTOS && (
            <label className="btn-ghost flex cursor-pointer items-center justify-center">
              {photos.length ? "Add more photos" : "Add photos"}
              <input id="photo" type="file" accept="image/*" multiple className="sr-only" onChange={onPhotos} />
            </label>
          )}
          <span className="text-sm text-cream-muted">
            Up to {MAX_PHOTOS}. The main photo shows on cards and matches. Photos are shrunk and their location data removed before upload.
          </span>
        </Section>

        <Section title="Private notes" open={!!draft.for_liora}>
          <Field label="Just for you: what they told you" hint="From their form, in their own words. Never shared with a match.">
            <textarea id="for_liora" rows={5} className="field" {...text("for_liora")} />
          </Field>
          <Field label="Your own notes" hint="Only you ever see these. Never shared with anyone.">
            <textarea id="private_notes" rows={5} className="field" {...text("private_notes")} />
          </Field>
        </Section>

        {duplicate && (
          <div role="alert" className="flex flex-col gap-2 rounded-xl bg-cream p-4 text-wine">
            <p className="font-semibold">{duplicate} Is this the same person?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="min-h-11 rounded-lg bg-wine px-4 font-bold text-cream" onClick={() => save(true)}>
                No, save as new
              </button>
              <Link href="/" className="flex min-h-11 items-center rounded-lg border-2 border-wine px-4 font-bold">
                Yes, go back
              </Link>
            </div>
          </div>
        )}
        {message && (
          <p role={message.kind === "error" ? "alert" : "status"} className={`rounded-lg px-3 py-2 font-semibold ${message.kind === "error" ? "bg-cream text-wine" : "text-blush"}`}>
            {message.text}
          </p>
        )}

        <div className="sticky bottom-20 z-[5] flex gap-2 rounded-2xl bg-wine/90 py-2 backdrop-blur">
          <button type="submit" disabled={saving} className="btn-primary flex-1">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>

        {!isNew && (
          <div className="mt-6 flex flex-col gap-2">
            {!confirmDelete ? (
              <button type="button" className="self-start text-cream-muted underline underline-offset-4" onClick={() => setConfirmDelete(true)}>
                Delete this person
              </button>
            ) : (
              <div className="flex flex-col gap-2 rounded-xl bg-cream p-4 text-wine">
                <p className="font-semibold">Delete {fullName(draft)} and their photo for good? This can&apos;t be undone.</p>
                <div className="flex gap-2">
                  <button type="button" className="min-h-11 rounded-lg bg-wine px-4 font-bold text-cream" onClick={remove}>
                    Delete for good
                  </button>
                  <button type="button" className="min-h-11 rounded-lg border-2 border-wine px-4 font-bold" onClick={() => setConfirmDelete(false)}>
                    Keep
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </form>

      {!isNew && id && (
        <UpdateLinkCard
          personId={id}
          token={draft.edit_token}
          tokenAt={draft.edit_token_at}
          greetName={(draft.contact_who && draft.contact_who !== "single" && draft.contact_name) || draft.first_name}
          firstName={draft.first_name}
          phone={draft.contact_phone || draft.phone}
          onChange={(t, at) => setDraft((d) => ({ ...d, edit_token: t, edit_token_at: at }))}
        />
      )}
    </Shell>
  );
}
