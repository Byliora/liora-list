"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AgeGap, ChipPicker, Field, PickList, LevelSlider, Section } from "@/components/FormBits";
import { AboutExtras, HobbyFields, LookingExtras, OriginsField, WorkFields } from "@/components/ProfileExtras";
import { Wordmark } from "@/components/Wordmark";
import { PhotoCropper } from "@/components/PhotoCropper";
import { prepareJpeg } from "@/lib/photo";
import { supabase } from "@/lib/supabase";
import {
  COMMUNITIES,
  COUNTRIES,
  KOSHER_LABELS,
  RELIGIOUS_LABELS,
  ageOf,
  ageText,
  cleanInstagram,
  cleanTraits,
  type Person,
  cmToFtIn,
  ftInToCm,
} from "@/lib/people";

const MAX_PHOTOS = 6;

/** Only these fields can come in from outside; everything else (status, notes) stays Liora's. */
type Answers = {
  first_name: string;
  surname: string;
  gender: "female" | "male" | null;
  date_of_birth: string | null;
  birth_year: number | null;
  height_cm: number | null;
  country: string | null;
  city: string | null;
  area: string | null;
  religious_level: number | null;
  kosher_level: number | null;
  community: string[] | null;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  linkedin: string | null;
  contact_who: "single" | "mother" | "father" | "other" | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  description: string | null;
  looking_for: string | null;
  pref_age_younger: number | null;
  pref_age_older: number | null;
  pref_religious: number[] | null;
  pref_kosher: number[] | null;
  pref_community: string[] | null;
  pref_countries: string[] | null;
  pref_anywhere: boolean;
} & Pick<Person, "occupation" | "education" | "career_history" | "hobbies" | "hobbies_more" | "traits" | "languages" | "origins" | "can_relocate" | "hair" | "looks_importance" | "pref_hair" | "pref_traits"
  | "pref_height_min" | "pref_languages" | "turn_ons" | "turn_offs" | "missed_before"
  | "birthplace" | "nationality" | "kids" | "wants_kids" | "smokes" | "for_liora">;

const EMPTY: Answers = {
  first_name: "",
  surname: "",
  gender: null,
  date_of_birth: null,
  birth_year: null,
  height_cm: null,
  country: null,
  city: null,
  area: null,
  religious_level: null,
  kosher_level: null,
  community: null,
  phone: null,
  email: null,
  instagram: null,
  linkedin: null,
  contact_who: null,
  contact_name: null,
  contact_phone: null,
  contact_email: null,
  description: null,
  looking_for: null,
  pref_age_younger: null,
  pref_age_older: null,
  pref_religious: null,
  pref_kosher: null,
  pref_community: null,
  pref_countries: null,
  pref_anywhere: false,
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
  looks_importance: null,
  pref_hair: null,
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
  for_liora: null,
};

function Page({ children }: { children: ReactNode }) {
  return (
    <main className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pb-16 pt-[max(24px,env(safe-area-inset-top))]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-24 -top-28 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(246,201,207,.22)_0%,transparent_70%)] md:h-[32rem] md:w-[32rem]"
      />
      <Wordmark variant="by" className="relative text-4xl" />
      {children}
    </main>
  );
}

export function ApplyForm() {
  const params = useSearchParams();
  // ?t= is Liora's open form for anyone; ?e= is one person's own link to update their profile.
  const editToken = params.get("e") ?? "";
  const isUpdate = !!editToken;
  const token = editToken || (params.get("t") ?? "");
  const [open, setOpen] = useState<boolean | null>(null);
  const [a, setA] = useState<Answers>(EMPTY);
  const [useYear, setUseYear] = useState(false);
  const [photos, setPhotos] = useState<{ blob: Blob; url: string }[]>([]);
  const [cropQueue, setCropQueue] = useState<Blob[]>([]);
  const [byWho, setByWho] = useState<"single" | "parent" | "other" | null>(null);
  const [byName, setByName] = useState("");
  const [byContact, setByContact] = useState("");
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState(""); // hidden from people; bots fill it in
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const validLink = !!supabase && /^[0-9a-f-]{36}$/i.test(token);
  useEffect(() => {
    if (!validLink) return;
    if (isUpdate) {
      supabase!.rpc("profile_for_edit", { t: token }).then(({ data }) => {
        if (data && typeof data === "object") {
          const saved = data as Partial<Answers>;
          const known = Object.fromEntries(Object.entries(saved).filter(([k]) => k in EMPTY)) as Partial<Answers>;
          setA({ ...EMPTY, ...known, pref_anywhere: !!saved.pref_anywhere, first_name: saved.first_name ?? "", surname: saved.surname ?? "" });
          setUseYear(!saved.date_of_birth && !!saved.birth_year);
          setOpen(true);
        } else setOpen(false);
      });
      return;
    }
    supabase!.rpc("form_is_open", { t: token }).then(({ data }) => setOpen(data === true));
  }, [token, validLink, isUpdate]);

  function set<K extends keyof Answers>(key: K, value: Answers[K]) {
    setA((x) => ({ ...x, [key]: value }));
  }
  const text = (key: keyof Answers) => ({
    value: (a[key] as string | null) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      set(key, (e.target.value === "" ? null : e.target.value) as never),
  });
  const num = (v: string) => (v === "" ? null : Number(v));

  async function addPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS - photos.length - cropQueue.length);
    e.target.value = "";
    const ready: Blob[] = [];
    for (const f of files) {
      try {
        ready.push(await prepareJpeg(f, 2400, 0.9));
      } catch {
        setError("One photo couldn't be read. Try a JPEG or PNG, or a screenshot of it.");
      }
    }
    setCropQueue((q) => [...q, ...ready]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!a.first_name.trim() || !a.surname.trim() || !a.gender) {
      setError("Please fill in first name, surname and gender.");
      return;
    }
    if (!byWho) {
      setError("Please say who is filling in this form.");
      return;
    }
    if (!consent) {
      setError("Please tick the consent box so Liora can keep these details.");
      return;
    }
    if (trap) {
      setDone(true); // quietly ignore bots
      return;
    }
    if (!supabase) return;
    setBusy(true);
    try {
      const paths: string[] = [];
      for (const p of photos) {
        const path = `${token}/${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage.from("submissions").upload(path, p.blob, { contentType: "image/jpeg" });
        if (upErr) throw upErr;
        paths.push(path);
      }
      const answers: Answers = {
        ...a,
        first_name: a.first_name.trim(),
        surname: a.surname.trim(),
        date_of_birth: useYear ? null : a.date_of_birth,
        birth_year: useYear ? a.birth_year : null,
        occupation: a.occupation?.trim() || null,
        education: a.education?.trim() || null,
        career_history: a.career_history?.trim() || null,
        hobbies_more: a.hobbies_more?.trim() || null,
        origins: a.origins?.trim() || null,
        birthplace: a.birthplace?.trim() || null,
        nationality: a.nationality?.trim() || null,
        turn_ons: a.turn_ons?.trim() || null,
        turn_offs: a.turn_offs?.trim() || null,
        missed_before: a.missed_before?.trim() || null,
        for_liora: a.for_liora?.trim() || null,
        pref_height_min: a.pref_height_min != null && a.pref_height_min >= 120 && a.pref_height_min <= 220 ? Math.round(a.pref_height_min) : null,
        pref_languages: a.pref_languages?.length ? a.pref_languages : null,
        traits: cleanTraits(a.traits),
        pref_traits: cleanTraits(a.pref_traits),
        languages: a.languages?.filter((l) => l.name.trim()).map((l) => ({ ...l, name: l.name.trim() })) || null,
      };
      if (!answers.languages?.length) answers.languages = null;
      const { error: subErr } = await supabase.rpc(isUpdate ? "submit_profile_update" : "submit_profile", {
        t: token,
        p: answers,
        photos: paths.length ? paths : null,
        by_who: byWho,
        by_name: byName.trim() || null,
        by_contact: byContact.trim() || null,
      });
      if (subErr) throw subErr;
      setDone(true);
      window.scrollTo(0, 0);
    } catch (err) {
      const msg = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
      setError(
        /too many/i.test(msg)
          ? "A lot of forms have come in just now. Please try again in an hour."
          : /not open/i.test(msg)
            ? "This form has just been closed. Please ask Liora for a new link."
            : "Couldn't send the form. Check your signal and try again; nothing you typed has been lost.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (open === null && validLink) {
    return (
      <Page>
        <p className="text-cream-muted">Loading…</p>
      </Page>
    );
  }
  if (!validLink || !open) {
    return (
      <Page>
        <p className="font-display text-3xl italic leading-tight text-blush">
          {isUpdate ? "This link has already been used or has run out." : "This form isn't open right now."}
        </p>
        <p className="text-cream-muted">
          {isUpdate ? "If you'd like to change anything else, please ask Liora for a new link." : "The link may be old or switched off. Please ask Liora for a new one."}
        </p>
      </Page>
    );
  }
  if (done) {
    return (
      <Page>
        <p className="font-display text-4xl italic leading-tight text-blush">Thank you.</p>
        <p className="max-w-[34ch] text-lg">
          {isUpdate ? "Your changes have been sent to Liora." : "Your details have been sent to Liora. She'll be in touch."}
        </p>
        <p className="text-cream-muted">You can close this page now.</p>
      </Page>
    );
  }

  const ft = a.height_cm ? cmToFtIn(a.height_cm) : null;
  const age = ageText({ date_of_birth: useYear ? null : a.date_of_birth, birth_year: useYear ? a.birth_year : null, approx_age: null });

  return (
    <Page>
      {cropQueue[0] && (
        <PhotoCropper
          source={cropQueue[0]}
          step={cropQueue.length > 1 ? `· ${cropQueue.length} left` : undefined}
          onDone={(blob) => {
            setPhotos((p) => [...p, { blob, url: URL.createObjectURL(blob) }]);
            setCropQueue((q) => q.slice(1));
          }}
          onCancel={() => setCropQueue((q) => q.slice(1))}
        />
      )}
      {isUpdate ? (
        <>
          <p className="relative font-display text-3xl italic leading-tight text-blush">Your details with Liora.</p>
          <p className="relative text-cream-muted">
            Here&apos;s what Liora has for you so far. Please check it, change anything that&apos;s out of date and add anything
            missing, then send it back. This link is just for you and works once.
          </p>
        </>
      ) : (
        <>
          <p className="relative font-display text-3xl italic leading-tight text-blush">Tell Liora about yourself.</p>
          <p className="relative text-cream-muted">
            Fill in as much as you&apos;re comfortable with. Only first name, surname and gender are needed. Your details go
            privately to Liora to help her find you a match.
          </p>
        </>
      )}

      <form onSubmit={submit} className="relative flex flex-col gap-3" noValidate>
        <Section title="About you" open>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name *">
              <input id="first_name" className="field" autoCapitalize="words" autoComplete="given-name" {...text("first_name")} />
            </Field>
            <Field label="Surname *">
              <input id="surname" className="field" autoCapitalize="words" autoComplete="family-name" {...text("surname")} />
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
                  aria-pressed={a.gender === g}
                  className={`min-h-12 rounded-xl border-2 font-bold ${a.gender === g ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
                >
                  {g === "female" ? "Female" : "Male"}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-cream">Age</legend>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {([false, true] as const).map((y) => (
                <button
                  key={String(y)}
                  type="button"
                  onClick={() => setUseYear(y)}
                  aria-pressed={useYear === y}
                  className={`min-h-11 rounded-xl border-2 font-semibold ${useYear === y ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
                >
                  {y ? "Year of birth" : "Date of birth"}
                </button>
              ))}
            </div>
            {useYear ? (
              <input id="birth_year" type="number" inputMode="numeric" placeholder="e.g. 1999" className="field" aria-label="Year of birth" value={a.birth_year ?? ""} onChange={(e) => set("birth_year", num(e.target.value))} />
            ) : (
              <input id="dob" type="date" className="field" aria-label="Date of birth" data-empty={!a.date_of_birth} {...text("date_of_birth")} />
            )}
            {age && <span className="text-sm text-cream-muted">Age {age}</span>}
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-cream">Height</legend>
            <div className="grid grid-cols-3 gap-2">
              <input id="height_cm" type="number" inputMode="numeric" placeholder="cm" className="field" aria-label="Height in cm" value={a.height_cm ?? ""} onChange={(e) => set("height_cm", num(e.target.value))} />
              <input id="height_ft" type="number" inputMode="numeric" placeholder="ft" className="field" aria-label="Height feet" value={ft?.ft ?? ""} onChange={(e) => { const f = Number(e.target.value || 0); set("height_cm", f ? ftInToCm(f, ft?.inch ?? 0) : null); }} />
              <input id="height_in" type="number" inputMode="numeric" placeholder="in" className="field" aria-label="Height inches" value={ft?.inch ?? ""} onChange={(e) => set("height_cm", ftInToCm(ft?.ft ?? 5, Number(e.target.value || 0)))} />
            </div>
            {ft && (
              <span className="text-sm text-cream-muted">
                {a.height_cm} cm = {ft.ft}ft {ft.inch}in
              </span>
            )}
          </fieldset>
          <Field label="Country">
            <select id="country" className="field" {...text("country")}>
              <option value="">Choose…</option>
              {COUNTRIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="City">
            <input id="city" className="field" autoCapitalize="words" {...text("city")} />
          </Field>
          <Field label="Area or neighbourhood">
            <input id="area" className="field" {...text("area")} />
          </Field>
          <LevelSlider id="religious_level" label="Religious level" labels={RELIGIOUS_LABELS} value={a.religious_level} onChange={(v) => set("religious_level", v)} />
          <LevelSlider id="kosher_level" label="Kosher" labels={KOSHER_LABELS} value={a.kosher_level} onChange={(v) => set("kosher_level", v)} />
          <ChipPicker
            legend="Jewish community (tick all that apply)"
            hint=" "
            options={COMMUNITIES.map((c) => ({ value: c.key as string, label: c.label }))}
            value={a.community}
            onChange={(v) => set("community", v)}
          />
          <OriginsField v={a} set={set} you />
          <AboutExtras v={a} set={set} you />
          <Field label="A little about you">
            <textarea id="description" rows={4} className="field" placeholder="Personality, what matters to you" {...text("description")} />
          </Field>
        </Section>

        <Section title="Work and studies">
          <WorkFields v={a} set={set} you />
        </Section>

        <Section title="Hobbies">
          <HobbyFields v={a} set={set} you />
        </Section>

        <Section title="Contact details">
          <Field label="Who should Liora contact?">
            <select id="contact_who" className="field" {...text("contact_who")}>
              <option value="">Choose…</option>
              <option value="single">Me</option>
              <option value="mother">My mother</option>
              <option value="father">My father</option>
              <option value="other">Someone else</option>
            </select>
          </Field>
          {a.contact_who && a.contact_who !== "single" && (
            <>
              <Field label="Their name">
                <input id="contact_name" className="field" {...text("contact_name")} />
              </Field>
              <Field label="Their phone" hint="With country code, e.g. +44 7700 900000">
                <input id="contact_phone" type="tel" className="field" {...text("contact_phone")} />
              </Field>
              <Field label="Their email">
                <input id="contact_email" type="email" className="field" {...text("contact_email")} />
              </Field>
            </>
          )}
          <Field label="Your phone" hint="With country code, e.g. +44 7700 900000">
            <input id="phone" type="tel" className="field" autoComplete="tel" {...text("phone")} />
          </Field>
          <Field label="Your email">
            <input id="email" type="email" className="field" autoComplete="email" {...text("email")} />
          </Field>
          <Field label="Instagram (optional)" hint="Your handle, e.g. @sarah.cohen">
            <input id="instagram" className="field" autoCapitalize="none" autoCorrect="off" value={a.instagram ? `@${a.instagram}` : ""} onChange={(e) => set("instagram", cleanInstagram(e.target.value) || null)} />
          </Field>
          <Field label="LinkedIn (optional)" hint="Paste your profile link">
            <input id="linkedin" className="field" autoCapitalize="none" autoCorrect="off" inputMode="url" {...text("linkedin")} />
          </Field>
        </Section>

        <Section title="What you're looking for">
          <AgeGap
            younger={a.pref_age_younger}
            older={a.pref_age_older}
            ownAge={ageOf({ date_of_birth: useYear ? null : a.date_of_birth, birth_year: useYear ? a.birth_year : null, approx_age: null })?.age ?? null}
            onChange={(y, o) => {
              set("pref_age_younger", y);
              set("pref_age_older", o);
            }}
            you
          />
          <ChipPicker
            legend="Religious level you'd be happy with"
            options={Object.entries(RELIGIOUS_LABELS).map(([v, l]) => ({ value: Number(v), label: l }))}
            value={a.pref_religious}
            onChange={(v) => set("pref_religious", v)}
          />
          <ChipPicker
            legend="Kosher you'd be happy with"
            options={Object.entries(KOSHER_LABELS).map(([v, l]) => ({ value: Number(v), label: l }))}
            value={a.pref_kosher}
            onChange={(v) => set("pref_kosher", v)}
          />
          <ChipPicker
            legend="Jewish community you'd be happy with"
            options={COMMUNITIES.map((c) => ({ value: c.key as string, label: c.label }))}
            value={a.pref_community}
            onChange={(v) => set("pref_community", v)}
          />
          <LookingExtras v={a} set={set} you />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-cream">Where they could live</legend>
            <button
              type="button"
              aria-pressed={a.pref_anywhere}
              onClick={() => set("pref_anywhere", !a.pref_anywhere)}
              className={`min-h-12 rounded-xl border-2 px-4 text-left font-semibold ${a.pref_anywhere ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
            >
              {a.pref_anywhere ? "✓ " : ""}Open to anywhere
            </button>
            {!a.pref_anywhere && (
              <PickList
                id="pref_countries"
                legend="Or only these countries"
                options={COUNTRIES.filter((c) => c !== "Other")}
                value={a.pref_countries}
                onChange={(v) => set("pref_countries", v)}
                addLabel="Add a country"
              />
            )}
          </fieldset>
          <Field label="Anything else you're looking for">
            <textarea id="looking_for" rows={4} className="field" {...text("looking_for")} />
          </Field>
        </Section>

        <Section title="Just for Liora">
          <p className="text-sm leading-relaxed">
            Anything important you&apos;d like Liora to know, about yourself or what you&apos;re looking for, that you
            don&apos;t want on the profile she shows to a match. Be as open and honest as you like.
          </p>
          <p className="-mt-3 text-xs font-semibold text-blush">Only Liora reads this. It is never shared with a match.</p>
          <Field label="Your message to Liora">
            <textarea
              id="for_liora"
              rows={6}
              className="field"
              maxLength={3000}
              placeholder="e.g. something about your past, your family, or what really matters to you"
              {...text("for_liora")}
            />
          </Field>
        </Section>

        <Section title={`${isUpdate ? "New photos" : "Photos"}${photos.length ? ` (${photos.length})` : ""}`}>
          {isUpdate && <p className="text-sm text-cream-muted">Liora keeps the photos she already has. Add new ones here if you like.</p>}
          {photos.length > 0 && (
            <ul className="grid grid-cols-3 gap-2">
              {photos.map((p, i) => (
                <li key={p.url} className="flex flex-col gap-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={`Photo ${i + 1}`} className="aspect-[4/5] w-full rounded-lg object-cover" />
                  <button type="button" onClick={() => setPhotos((list) => list.filter((_, k) => k !== i))} className="min-h-9 rounded-lg border border-wine-line text-sm text-cream-muted">
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          {photos.length < MAX_PHOTOS && (
            <label className="btn-ghost flex cursor-pointer items-center justify-center">
              {photos.length ? "Add more photos" : "Add photos"}
              <input id="photos" type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} />
            </label>
          )}
          <span className="text-sm text-cream-muted">Up to {MAX_PHOTOS}. Photos are made smaller and their location data removed before sending.</span>
        </Section>

        <section className="card flex flex-col gap-3 p-4">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-bold">Who is filling in this form? *</legend>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["single", "Me, the single"],
                  ["parent", "A parent"],
                  ["other", "Someone else"],
                ] as const
              ).map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setByWho(v)}
                  aria-pressed={byWho === v}
                  className={`min-h-12 rounded-xl border-2 px-2 text-sm font-semibold ${byWho === v ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
                >
                  {l}
                </button>
              ))}
            </div>
          </fieldset>
          {byWho && byWho !== "single" && (
            <>
              <Field label="Your name">
                <input id="by_name" className="field" value={byName} onChange={(e) => setByName(e.target.value)} />
              </Field>
              <Field label="Your phone or email">
                <input id="by_contact" className="field" value={byContact} onChange={(e) => setByContact(e.target.value)} />
              </Field>
            </>
          )}
          <label className="flex items-start gap-3">
            <input id="consent" type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-cream" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span className="text-sm leading-relaxed">
              I agree that Liora may keep these details, including religious details and photos, to help find a match.
              When she suggests {byWho && byWho !== "single" ? "the single" : "you"} to a possible match, that person may see
              the photos, age, height, where {byWho && byWho !== "single" ? "they were" : "you were"} born, nationality, origins,
              religious background and work situation, along with the &ldquo;about&rdquo; answers. Anything written under
              &ldquo;Just for Liora&rdquo; is never shared with a match. Contact details are only passed on once
              both sides are happy to go ahead.
              {byWho && byWho !== "single" ? " The single knows about this form and is happy for it to be sent." : ""} You can ask
              Liora to delete these details at any time. *
            </span>
          </label>
          {/* Hidden from people; automated spam fills it in. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label>
              Leave this empty
              <input tabIndex={-1} autoComplete="off" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} />
            </label>
          </div>
        </section>

        {error && (
          <p role="alert" className="rounded-lg bg-cream px-3 py-2 font-semibold text-wine">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? "Sending…" : "Send to Liora"}
        </button>
      </form>
    </Page>
  );
}
