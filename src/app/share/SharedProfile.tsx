"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Wordmark } from "@/components/Wordmark";
import { PhotoCarousel } from "@/components/PhotoCarousel";
import { supabase } from "@/lib/supabase";
import {
  KOSHER_LABELS,
  RELIGIOUS_LABELS,
  communityText,
  heightText,
  instagramUrl,
  languagesText,
  linkedinUrl,
  type Language,
} from "@/lib/people";

type Shared = {
  first_name: string;
  surname?: string;
  gender?: "male" | "female";
  age?: number;
  age_approx?: boolean;
  country?: string;
  city?: string;
  area?: string;
  height_cm?: number;
  religious_level?: number;
  kosher_level?: number;
  community?: string[];
  origins?: string;
  birthplace?: string;
  nationality?: string;
  occupation?: string;
  education?: string;
  career_history?: string;
  hobbies?: string[];
  traits?: string[];
  languages?: Language[];
  can_relocate?: "yes" | "maybe" | "no";
  description?: string;
  pref_traits?: string[];
  looking_for?: string;
  photos?: string[];
  phone?: string;
  email?: string;
  instagram?: string;
  linkedin?: string;
  contact_who?: string;
  contact_name?: string;
  contact_phone?: string;
  contact_email?: string;
  expires_at?: string;
};

function Page({ children }: { children: ReactNode }) {
  return (
    <main className="relative mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pb-16 pt-[max(24px,env(safe-area-inset-top))]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -right-24 -top-28 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(246,201,207,.22)_0%,transparent_70%)]"
      />
      <Wordmark variant="by" className="relative text-4xl" />
      {children}
    </main>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card flex flex-col gap-3 p-4">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  const shown = rows.filter(([, v]) => v);
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-cream-muted">{k}</dt>
          <dd className="whitespace-pre-wrap break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((t) => (
        <li key={t} className="rounded-full border-2 border-wine-line px-3 py-1 text-sm font-semibold">
          {t}
        </li>
      ))}
    </ul>
  );
}

export function SharedProfile() {
  const id = useSearchParams().get("s") ?? "";
  const valid = !!supabase && /^[0-9a-f-]{36}$/i.test(id);
  const [p, setP] = useState<Shared | null | undefined>(undefined);

  useEffect(() => {
    if (!valid) return;
    supabase!.rpc("shared_profile", { t: id }).then(({ data }) => setP((data as Shared | null) ?? null));
  }, [id, valid]);

  if (valid && p === undefined) {
    return (
      <Page>
        <p className="text-cream-muted">Loading…</p>
      </Page>
    );
  }
  if (!valid || !p) {
    return (
      <Page>
        <p className="font-display text-3xl italic leading-tight text-blush">This profile isn&apos;t available.</p>
        <p className="text-cream-muted">The link may have run out or been turned off. Please ask Liora if you&apos;d like to see it again.</p>
      </Page>
    );
  }

  const place = [p.area, p.city, p.country].filter(Boolean).join(", ");
  const contactWho =
    p.contact_who === "mother" ? "Mother" : p.contact_who === "father" ? "Father" : p.contact_who === "single" ? `${p.first_name} directly` : p.contact_who ? "Contact" : null;
  const hasContact = p.phone || p.email || p.contact_phone || p.contact_email || p.instagram || p.linkedin;

  return (
    <Page>
      <p className="relative flex flex-wrap items-center gap-2 text-sm text-cream-muted">
        <span className="rounded-full bg-cream px-2 py-0.5 text-xs font-bold text-wine">View only</span>
        Shared privately by Liora. Please don&apos;t forward this page.
      </p>

      <div className="card relative overflow-hidden">
        {p.photos?.length ? (
          <PhotoCarousel urls={p.photos} />
        ) : (
          <div className="flex aspect-[4/5] w-full items-center justify-center bg-[linear-gradient(160deg,var(--wine-band),var(--wine-card))] font-display text-7xl italic text-blush">
            {p.first_name[0]}
            {p.surname?.[0]}
          </div>
        )}
        <div className="flex flex-col gap-1 p-4">
          <h1 className="font-display text-4xl italic leading-tight text-blush">
            {p.first_name} {p.surname}
          </h1>
          <p className="text-lg">
            {[p.age != null ? `${p.age_approx ? "About " : ""}${p.age}` : null, place].filter(Boolean).join(" · ")}
          </p>
          {p.occupation && <p className="text-cream-muted">{p.occupation}</p>}
          {p.traits?.length ? <p className="mt-1 font-display text-xl italic">{p.traits.slice(0, 3).join(" · ")}</p> : null}
        </div>
      </div>

      {p.description && (
        <Block title={`About ${p.first_name}`}>
          <p className="whitespace-pre-wrap">{p.description}</p>
        </Block>
      )}

      <Block title="Background">
        <Rows
          rows={[
            ["Religious level", p.religious_level ? RELIGIOUS_LABELS[p.religious_level] : null],
            ["Kosher", p.kosher_level ? KOSHER_LABELS[p.kosher_level] : null],
            ["Jewish community", communityText(p.community ?? null) || null],
            ["Born in", p.birthplace],
            ["Nationality", p.nationality],
            ["Origins", p.origins],
            ["Height", p.height_cm ? heightText(p.height_cm) : null],
            ["Languages", languagesText(p.languages) || null],
            ["Could move", p.can_relocate ? { yes: "Yes", maybe: "Maybe", no: "No" }[p.can_relocate] : null],
          ]}
        />
      </Block>

      {(p.occupation || p.education || p.career_history) && (
        <Block title="Work and studies">
          <Rows
            rows={[
              ["Now", p.occupation],
              ["Studied", p.education],
              ["Before", p.career_history],
            ]}
          />
        </Block>
      )}

      {p.hobbies?.length ? (
        <Block title="Enjoys">
          <Chips items={p.hobbies} />
        </Block>
      ) : null}

      {(p.pref_traits?.length || p.looking_for) && (
        <Block title="Looking for">
          {p.pref_traits?.length ? <Chips items={p.pref_traits} /> : null}
          {p.looking_for && <p className="whitespace-pre-wrap">{p.looking_for}</p>}
        </Block>
      )}

      {hasContact && (
        <Block title="Contact">
          <Rows
            rows={[
              ["Who to contact", contactWho ? `${contactWho}${p.contact_name && p.contact_who !== "single" ? ` (${p.contact_name})` : ""}` : null],
              ["Phone", p.contact_phone || p.phone ? <a href={`tel:${p.contact_phone || p.phone}`} className="underline underline-offset-4">{p.contact_phone || p.phone}</a> : null],
              ["Email", p.contact_email || p.email ? <a href={`mailto:${p.contact_email || p.email}`} className="underline underline-offset-4">{p.contact_email || p.email}</a> : null],
              ["Instagram", p.instagram ? <a href={instagramUrl(p.instagram)} target="_blank" rel="noreferrer" className="underline underline-offset-4">@{p.instagram}</a> : null],
              ["LinkedIn", p.linkedin ? <a href={linkedinUrl(p.linkedin)} target="_blank" rel="noreferrer" className="underline underline-offset-4">Profile</a> : null],
            ]}
          />
        </Block>
      )}

      <p className="text-center text-sm text-cream-muted">
        Interested? Let Liora know.
        {p.expires_at && ` This page works until ${new Date(p.expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.`}
      </p>
    </Page>
  );
}
