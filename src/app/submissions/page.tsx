"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { Shell } from "@/components/Shell";
import { ZodiacBadge } from "@/components/ZodiacBadge";
import { db } from "@/lib/supabase";
import { refreshPending } from "@/lib/pending";
import { HAIR, KOSHER_LABELS, RELIGIOUS_LABELS, WANTS_KIDS_LABELS, ageGapText, ageText, communityText, fullName, hairText, heightText, kidsText, languagesText, type Language } from "@/lib/people";

type Submission = {
  id: string;
  payload: Record<string, unknown>;
  photo_paths: string[] | null;
  submitted_by: "single" | "parent" | "other" | null;
  submitter_name: string | null;
  submitter_contact: string | null;
  consent_at: string;
  created_at: string;
  /** Set when the person filled in their own update link: an update, not a new person. */
  person_id: string | null;
};

/** Which saved fields each row in the inbox shows, to mark what an update changed. */
const ROW_KEYS: Record<string, string[]> = {
  Age: ["date_of_birth", "birth_year"],
  Gender: ["gender"],
  Height: ["height_cm"],
  "Lives in": ["area", "city", "country"],
  "Religious level": ["religious_level"],
  Kosher: ["kosher_level"],
  "Jewish community": ["community"],
  Phone: ["phone"],
  Email: ["email"],
  Contact: ["contact_who", "contact_name", "contact_phone", "contact_email"],
  Instagram: ["instagram"],
  LinkedIn: ["linkedin"],
  Does: ["occupation"],
  Studied: ["education"],
  "Work so far": ["career_history"],
  Hobbies: ["hobbies"],
  "More on hobbies": ["hobbies_more"],
  "Born in": ["birthplace"],
  Nationality: ["nationality"],
  "Top 5 traits": ["traits"],
  Languages: ["languages"],
  Origins: ["origins"],
  "Could move": ["can_relocate"],
  Hair: ["hair"],
  Children: ["kids"],
  "Wants children": ["wants_kids"],
  Smokes: ["smokes"],
  About: ["description"],
  "Age gap": ["pref_age_younger", "pref_age_older"],
  "Top 5 wanted": ["pref_traits"],
  "Min. height": ["pref_height_min"],
  "Partner speaks": ["pref_languages"],
  "Turn-ons": ["turn_ons"],
  "Turn-offs": ["turn_offs"],
  "Missing before": ["missed_before"],
  "Just for Liora": ["for_liora"],
  "Looks matter": ["looks_importance"],
  "Hair type": ["pref_hair"],
  "Looking for": ["looking_for"],
};

const norm = (v: unknown) => (v === undefined || v === "" || (Array.isArray(v) && v.length === 0) ? null : JSON.stringify(v));

/**
 * Only well-formed answers from outside are kept. A null stays null (on an update it
 * clears the field); anything malformed is dropped (on an update, left as it was).
 */
function cleanAnswers(p: Record<string, unknown>, update: boolean): Record<string, unknown> {
  const person: Record<string, unknown> = {};
  for (const k of ALLOWED) {
    if (!(k in p)) continue;
    if (p[k] === "") {
      if (update) person[k] = null;
      continue;
    }
    if (p[k] === null && !update) continue;
    person[k] = p[k];
  }
  const has = (k: string) => k in person && person[k] !== null;
  if (has("gender") && person.gender !== "male" && person.gender !== "female") delete person.gender;
  if (person.gender === null) delete person.gender;
  for (const k of ["traits", "pref_traits"]) {
    if (!has(k)) continue;
    const t = Array.isArray(person[k]) ? (person[k] as unknown[]).filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().slice(0, 60)).filter((x, i, all) => all.indexOf(x) === i).slice(0, 5) : [];
    person[k] = t.length ? t : null;
  }
  if (has("hair") && !HAIR.some((h) => h.key === person.hair)) delete person.hair;
  if (has("pref_hair")) {
    const h = Array.isArray(person.pref_hair) ? (person.pref_hair as unknown[]).filter((x) => HAIR.some((y) => y.key === x)) : [];
    person.pref_hair = h.length ? h : null;
  }
  if (has("can_relocate") && !["yes", "maybe", "no"].includes(person.can_relocate as string)) delete person.can_relocate;
  if (has("wants_kids") && !["yes", "maybe", "no"].includes(person.wants_kids as string)) delete person.wants_kids;
  if (has("smokes") && typeof person.smokes !== "boolean") delete person.smokes;
  if (has("kids") && !(typeof person.kids === "number" && Number.isInteger(person.kids) && person.kids >= 0 && person.kids <= 20)) delete person.kids;
  if (has("pref_height_min") && !(typeof person.pref_height_min === "number" && person.pref_height_min >= 120 && person.pref_height_min <= 220)) delete person.pref_height_min;
  if (has("pref_height_min")) person.pref_height_min = Math.round(person.pref_height_min as number);
  if (has("pref_languages")) {
    const l = Array.isArray(person.pref_languages) ? (person.pref_languages as unknown[]).filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().slice(0, 40)).slice(0, 10) : [];
    person.pref_languages = l.length ? l : null;
  }
  for (const k of ["looks_importance", "pref_age_younger", "pref_age_older"]) {
    if (!has(k)) continue;
    const n = person[k];
    const lo = k === "looks_importance" ? 1 : -15;
    const hi = k === "looks_importance" ? 10 : 15;
    if (typeof n !== "number" || !Number.isInteger(n) || n < lo || n > hi) delete person[k];
  }
  if (has("languages")) {
    const l = Array.isArray(person.languages)
      ? (person.languages as unknown[])
          .filter((x): x is Language => !!x && typeof x === "object" && typeof (x as Language).name === "string" && ["native", "fluent", "ok"].includes((x as Language).level))
          .map((x) => ({ name: x.name.trim().slice(0, 40), level: x.level }))
          .filter((x) => x.name)
          .slice(0, 8)
      : [];
    person.languages = l.length ? l : null;
  }
  for (const [k, n] of [["occupation", 120], ["origins", 120], ["birthplace", 120], ["nationality", 120], ["turn_ons", 600], ["turn_offs", 600], ["missed_before", 800], ["for_liora", 3000], ["education", 600], ["career_history", 1200], ["hobbies_more", 800]] as const) {
    if (!has(k)) continue;
    if (typeof person[k] === "string") person[k] = (person[k] as string).slice(0, n);
    else delete person[k];
  }
  if (has("hobbies")) {
    const h = Array.isArray(person.hobbies) ? (person.hobbies as unknown[]).filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().slice(0, 40)).slice(0, 20) : [];
    person.hobbies = h.length ? h : null;
  }
  return person;
}

/** The only fields copied from a form into a profile. */
const ALLOWED = [
  "first_name", "surname", "gender", "date_of_birth", "birth_year", "height_cm", "country", "city", "area",
  "religious_level", "kosher_level", "community", "phone", "email", "instagram", "linkedin", "contact_who",
  "contact_name", "contact_phone", "contact_email", "description", "looking_for", "pref_age_min", "pref_age_max",
  "pref_age_younger", "pref_age_older", "pref_hair", "looks_importance", "pref_traits", "occupation", "education", "career_history", "hobbies", "hobbies_more", "traits",
  "languages", "origins", "can_relocate", "hair", "pref_religious", "pref_kosher", "pref_community", "pref_countries", "pref_anywhere",
  "birthplace", "nationality", "kids", "wants_kids", "smokes", "turn_ons", "turn_offs", "missed_before", "pref_languages", "pref_height_min", "for_liora",
] as const;

const BY: Record<string, string> = { single: "the single", parent: "a parent", other: "someone else" };

function s(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v : null;
}

function Inbox() {
  const [items, setItems] = useState<Submission[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [dupe, setDupe] = useState<{ id: string; text: string } | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string; personId?: string } | null>(null);
  // The saved profiles that updates are for, to show what changed.
  const [current, setCurrent] = useState<Record<string, Record<string, unknown>>>({});

  async function load() {
    const { data, error } = await db().from("submissions").select("*").order("created_at", { ascending: false });
    if (error) {
      setNotice({ ok: false, text: "Couldn't load submissions. Check your signal and reload the page." });
      setItems([]);
      return;
    }
    const list = (data as Submission[]) ?? [];
    setItems(list);
    refreshPending(); // keep the menu badge in step
    const ids = [...new Set(list.map((x) => x.person_id).filter((x): x is string => !!x))];
    if (ids.length) {
      const { data: ps } = await db().from("people").select(["id", "photo_paths", ...ALLOWED].join(",")).in("id", ids);
      setCurrent(Object.fromEntries(((ps ?? []) as unknown as Record<string, unknown>[]).map((x) => [x.id as string, x])));
    }
    const paths = list.flatMap((x) => x.photo_paths ?? []);
    if (paths.length) {
      const { data: signed } = await db().storage.from("submissions").createSignedUrls(paths, 600);
      const map: Record<string, string> = {};
      signed?.forEach((x) => {
        if (x.path && x.signedUrl) map[x.path] = x.signedUrl;
      });
      setThumbs(map);
    }
  }
  useEffect(() => {
    load(); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  async function removeSubmission(sub: Submission) {
    if (sub.photo_paths?.length) await db().storage.from("submissions").remove(sub.photo_paths);
    const { error } = await db().from("submissions").delete().eq("id", sub.id);
    if (error) throw error;
  }

  async function approveUpdate(sub: Submission) {
    const target = current[sub.person_id!];
    if (!target) {
      setNotice({ ok: false, text: "That person is no longer in your list. You can delete this update." });
      return;
    }
    setBusy(sub.id);
    try {
      const changes = cleanAnswers(sub.payload, true);
      const first = s(sub.payload.first_name);
      const last = s(sub.payload.surname);
      if (first) changes.first_name = first.trim();
      if (last) changes.surname = last.trim();
      // New photos are added after the ones she already has (up to 6 in all).
      const existing = (target.photo_paths as string[] | null) ?? [];
      const room = Math.max(0, 6 - existing.length);
      const added: string[] = [];
      if (sub.photo_paths?.length && room) {
        const { data: u } = await db().auth.getUser();
        for (const [i, from] of sub.photo_paths.slice(0, room).entries()) {
          const { data: file, error: dlErr } = await db().storage.from("submissions").download(from);
          if (dlErr || !file) continue;
          const to = `${u.user?.id}/${sub.person_id}-${crypto.randomUUID()}-${i}.jpg`;
          const { error: upErr } = await db().storage.from("photos").upload(to, file, { contentType: "image/jpeg" });
          if (!upErr) added.push(to);
        }
      }
      if (added.length) {
        changes.photo_paths = [...existing, ...added];
        changes.photo_path = existing[0] ?? added[0];
      }
      const { error } = await db().from("people").update(changes).eq("id", sub.person_id!);
      if (error) throw error;
      await removeSubmission(sub);
      setNotice({ ok: true, text: `${fullName({ first_name: String(changes.first_name ?? target.first_name), surname: String(changes.surname ?? target.surname) })}'s profile is updated.`, personId: sub.person_id! });
      await load();
    } catch (err) {
      const detail = err && typeof err === "object" && "message" in err ? ` (Details: ${String((err as { message: unknown }).message)})` : "";
      setNotice({ ok: false, text: `Couldn't update them. Check your signal and try again.${detail}` });
    } finally {
      setBusy(null);
    }
  }

  async function approve(sub: Submission, force = false) {
    setNotice(null);
    if (sub.person_id) return approveUpdate(sub);
    const p = sub.payload;
    const first = s(p.first_name) ?? "";
    const last = s(p.surname) ?? "";
    if (!force) {
      const { data: same } = await db().from("people").select("id").ilike("first_name", first).ilike("surname", last);
      if (same?.length) {
        setDupe({ id: sub.id, text: `${first} ${last} is already in your list. Add them again anyway?` });
        return;
      }
    }
    setDupe(null);
    setBusy(sub.id);
    try {
      const person: Record<string, unknown> = { status: "Available", ...cleanAnswers(p, false) };
      person.first_name = first.trim();
      person.surname = last.trim();
      const { data: created, error } = await db().from("people").insert(person).select("id").single();
      if (error) throw error;

      // Move the photos into her private photos, main first.
      if (sub.photo_paths?.length) {
        const { data: u } = await db().auth.getUser();
        const paths: string[] = [];
        for (const [i, from] of sub.photo_paths.entries()) {
          const { data: file, error: dlErr } = await db().storage.from("submissions").download(from);
          if (dlErr || !file) continue;
          const to = `${u.user?.id}/${created.id}-${crypto.randomUUID()}-${i}.jpg`;
          const { error: upErr } = await db().storage.from("photos").upload(to, file, { contentType: "image/jpeg" });
          if (!upErr) paths.push(to);
        }
        if (paths.length) await db().from("people").update({ photo_paths: paths, photo_path: paths[0] }).eq("id", created.id);
      }
      await removeSubmission(sub);
      setNotice({ ok: true, text: `${first} ${last} added to your list.`, personId: created.id });
      await load();
    } catch (err) {
      const detail = err && typeof err === "object" && "message" in err ? ` (Details: ${String((err as { message: unknown }).message)})` : "";
      setNotice({ ok: false, text: `Couldn't add them. Check your signal and try again.${detail}` });
    } finally {
      setBusy(null);
    }
  }

  async function del(sub: Submission) {
    setBusy(sub.id);
    try {
      await removeSubmission(sub);
      setConfirmDelete(null);
      setNotice({ ok: true, text: "Submission deleted." });
      await load();
    } catch {
      setNotice({ ok: false, text: "Couldn't delete it. Check your signal and try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Shell title="Submissions" back={{ href: "/more", label: "More" }}>
      <p className="text-cream-muted">Forms sent in through your By Liora link. Nothing joins your list until you approve it.</p>
      {notice && (
        <p role={notice.ok ? "status" : "alert"} className={notice.ok ? "font-semibold text-blush" : "rounded-lg bg-cream px-3 py-2 font-semibold text-wine"}>
          {notice.text}{" "}
          {notice.personId && (
            <Link href={`/person?id=${notice.personId}`} className="underline underline-offset-4">
              Open their profile
            </Link>
          )}
        </p>
      )}
      {!items && <p className="text-cream-muted">Loading…</p>}
      {items && items.length === 0 && (
        <div className="card flex flex-col gap-2 p-5">
          <p className="font-display text-2xl italic text-blush">No new submissions</p>
          <p className="text-cream-muted">When someone fills in your form, they&apos;ll appear here for you to check.</p>
        </div>
      )}
      <ul className="flex flex-col gap-3">
        {(items ?? []).map((sub) => {
          const p = sub.payload;
          const person = {
            first_name: s(p.first_name) ?? "",
            surname: s(p.surname) ?? "",
            date_of_birth: s(p.date_of_birth),
            birth_year: typeof p.birth_year === "number" ? p.birth_year : null,
            approx_age: null,
          };
          const isOpen = openId === sub.id;
          const target = sub.person_id ? current[sub.person_id] : undefined;
          const rows: [string, string | null][] = [
            ["Age", ageText(person) || null],
            ["Gender", p.gender === "male" ? "Male" : p.gender === "female" ? "Female" : null],
            ["Height", typeof p.height_cm === "number" ? heightText(p.height_cm) : null],
            ["Lives in", [s(p.area), s(p.city), s(p.country)].filter(Boolean).join(", ") || null],
            ["Religious level", typeof p.religious_level === "number" ? RELIGIOUS_LABELS[p.religious_level] : null],
            ["Kosher", typeof p.kosher_level === "number" ? KOSHER_LABELS[p.kosher_level] : null],
            ["Jewish community", communityText(Array.isArray(p.community) ? (p.community as string[]) : null) || null],
            ["Phone", s(p.phone)],
            ["Email", s(p.email)],
            ["Contact", [s(p.contact_who), s(p.contact_name), s(p.contact_phone), s(p.contact_email)].filter(Boolean).join(" · ") || null],
            ["Instagram", s(p.instagram) ? `@${s(p.instagram)}` : null],
            ["LinkedIn", s(p.linkedin)],
            ["Does", s(p.occupation)],
            ["Studied", s(p.education)],
            ["Work so far", s(p.career_history)],
            ["Hobbies", Array.isArray(p.hobbies) ? (p.hobbies as string[]).join(", ") || null : null],
            ["More on hobbies", s(p.hobbies_more)],
            ["Born in", s(p.birthplace)],
            ["Nationality", s(p.nationality)],
            ["Top 5 traits", Array.isArray(p.traits) ? (p.traits as string[]).map((t, i) => `${i + 1}. ${t}`).join("  ") : null],
            ["Languages", Array.isArray(p.languages) ? languagesText(p.languages as Language[]) || null : null],
            ["Origins", s(p.origins)],
            ["Could move", s(p.can_relocate) ? { yes: "Yes", maybe: "Maybe", no: "No" }[p.can_relocate as string] ?? null : null],
            ["Hair", hairText(s(p.hair)) || null],
            ["Children", typeof p.kids === "number" ? kidsText(p.kids) : null],
            ["Wants children", s(p.wants_kids) ? WANTS_KIDS_LABELS[p.wants_kids as "yes" | "maybe" | "no"] ?? null : null],
            ["Smokes", typeof p.smokes === "boolean" ? (p.smokes ? "Yes" : "No") : null],
            ["About", s(p.description)],
            ["Age gap", typeof p.pref_age_younger === "number" || typeof p.pref_age_older === "number"
              ? ageGapText(typeof p.pref_age_younger === "number" ? p.pref_age_younger : null, typeof p.pref_age_older === "number" ? p.pref_age_older : null)
              : null],
            ["Top 5 wanted", Array.isArray(p.pref_traits) ? (p.pref_traits as string[]).map((t, i) => `${i + 1}. ${t}`).join("  ") : null],
            ["Min. height", typeof p.pref_height_min === "number" ? `${p.pref_height_min} cm` : null],
            ["Partner speaks", Array.isArray(p.pref_languages) ? (p.pref_languages as string[]).join(", ") || null : null],
            ["Turn-ons", s(p.turn_ons)],
            ["Turn-offs", s(p.turn_offs)],
            ["Missing before", s(p.missed_before)],
            ["Just for Liora", s(p.for_liora)],
            ["Looks matter", typeof p.looks_importance === "number" ? `${p.looks_importance} / 10` : null],
            ["Hair type", Array.isArray(p.pref_hair) ? HAIR.filter((h) => (p.pref_hair as string[]).includes(h.key)).map((h) => h.label).join(", ") || null : null],
            ["Looking for", s(p.looking_for)],
          ];
          const changed = new Set(
            target ? rows.map(([k]) => k).filter((k) => (ROW_KEYS[k] ?? []).some((f) => f in p && norm(p[f]) !== norm(target[f]))) : [],
          );
          return (
            <li key={sub.id} className="card flex flex-col gap-3 p-4">
              <button type="button" onClick={() => setOpenId(isOpen ? null : sub.id)} className="flex items-center gap-3 text-left" aria-expanded={isOpen}>
                {sub.photo_paths?.[0] && thumbs[sub.photo_paths[0]] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumbs[sub.photo_paths[0]]} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-cream text-lg font-bold text-wine">
                    {person.first_name[0]}
                    {person.surname[0]}
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-lg font-bold">{fullName(person)}</span>
                    <ZodiacBadge dob={person.date_of_birth} />
                  </span>
                  <span className="truncate text-sm text-cream-muted">{[ageText(person), s(p.city) ?? s(p.country)].filter(Boolean).join(" · ")}</span>
                  {sub.person_id && (
                    <span className="mt-0.5 self-start rounded-full bg-cream px-2 py-0.5 text-xs font-bold text-wine">
                      {target ? "Update to their profile" : "Update (profile deleted)"}
                    </span>
                  )}
                  <span className="text-xs text-cream-muted">
                    Sent by {BY[sub.submitted_by ?? ""] ?? "someone"}
                    {sub.submitter_name ? ` (${sub.submitter_name})` : ""} ·{" "}
                    {new Date(sub.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                </span>
                <span aria-hidden="true" className={`text-cream-muted transition ${isOpen ? "rotate-180" : ""}`}>⌄</span>
              </button>

              {isOpen && (
                <div className="flex flex-col gap-3">
                  {sub.photo_paths && sub.photo_paths.length > 1 && (
                    <div className="-mx-1 flex gap-2 overflow-x-auto px-1">
                      {sub.photo_paths.map((ph) =>
                        thumbs[ph] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img key={ph} src={thumbs[ph]} alt="" className="h-28 w-24 shrink-0 rounded-lg object-cover" />
                        ) : null,
                      )}
                    </div>
                  )}
                  {target && (
                    <p className="rounded-lg border border-wine-line px-3 py-2 text-sm">
                      {changed.size
                        ? `${changed.size} ${changed.size === 1 ? "thing" : "things"} changed, marked below.`
                        : "Nothing changed from what you have."}
                      {sub.photo_paths?.length ? ` ${sub.photo_paths.length} new photo${sub.photo_paths.length === 1 ? "" : "s"} will be added.` : ""}
                    </p>
                  )}
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                    {rows
                      .filter(([k, v]) => v || changed.has(k))
                      .map(([k, v]) => (
                        <div key={k} className="contents">
                          <dt className={changed.has(k) ? "font-bold text-blush" : "text-cream-muted"}>
                            {changed.has(k) ? "● " : ""}
                            {k}
                          </dt>
                          <dd className={`whitespace-pre-wrap break-words ${changed.has(k) ? "font-semibold" : ""}`}>{v ?? "(removed)"}</dd>
                        </div>
                      ))}
                    {sub.submitter_contact && (
                      <div className="contents">
                        <dt className="text-cream-muted">Sender&apos;s contact</dt>
                        <dd className="break-words">{sub.submitter_contact}</dd>
                      </div>
                    )}
                    <div className="contents">
                      <dt className="text-cream-muted">Consent</dt>
                      <dd>Given {new Date(sub.consent_at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</dd>
                    </div>
                  </dl>
                </div>
              )}

              {dupe?.id === sub.id && (
                <div role="alert" className="flex flex-col gap-2 rounded-xl bg-cream p-3 text-wine">
                  <p className="font-semibold">{dupe.text}</p>
                  <div className="flex gap-2">
                    <button type="button" className="min-h-11 rounded-lg bg-wine px-4 font-bold text-cream" onClick={() => approve(sub, true)}>
                      Yes, add
                    </button>
                    <button type="button" className="min-h-11 rounded-lg border-2 border-wine px-4 font-bold" onClick={() => setDupe(null)}>
                      Not now
                    </button>
                  </div>
                </div>
              )}

              {confirmDelete === sub.id ? (
                <div className="flex flex-col gap-2 rounded-xl bg-cream p-3 text-wine">
                  <p className="font-semibold">Delete this submission and its photos for good?</p>
                  <div className="flex gap-2">
                    <button type="button" disabled={busy === sub.id} className="min-h-11 rounded-lg bg-wine px-4 font-bold text-cream" onClick={() => del(sub)}>
                      Delete
                    </button>
                    <button type="button" className="min-h-11 rounded-lg border-2 border-wine px-4 font-bold" onClick={() => setConfirmDelete(null)}>
                      Keep
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button type="button" disabled={busy === sub.id} className="btn-primary flex-1" onClick={() => approve(sub)}>
                    {busy === sub.id ? (sub.person_id ? "Updating…" : "Adding…") : sub.person_id ? "Approve update" : "Approve"}
                  </button>
                  <button type="button" disabled={busy === sub.id} className="btn-ghost" onClick={() => setConfirmDelete(sub.id)}>
                    Delete
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}

export default function Page() {
  return (
    <AuthGate>
      <Inbox />
    </AuthGate>
  );
}
