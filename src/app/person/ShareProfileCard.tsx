"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/supabase";
import { shareLink } from "@/lib/settings";
import { fullName, phoneDigits, type Person } from "@/lib/people";
import { PersonSearch } from "@/components/PersonSearch";

const DAYS = 30;

type Share = { id: string; sent_to: string | null; include_contact: boolean; created_at: string; expires_at: string };
type Other = Pick<Person, "id" | "first_name" | "surname" | "gender" | "photo_path" | "phone" | "contact_phone" | "contact_name" | "contact_who">;

/**
 * Send this profile to a potential match (or their family) as a read-only page.
 * Private notes, status, date of birth and exact preferences are never included.
 */
export function ShareProfileCard({ person }: { person: Pick<Person, "id" | "first_name" | "surname" | "gender" | "photo_path" | "photo_paths"> }) {
  const [shares, setShares] = useState<Share[] | null>(null);
  const [others, setOthers] = useState<Other[]>([]);
  const [faces, setFaces] = useState<Record<string, string>>({});
  const [making, setMaking] = useState(false);
  const [forId, setForId] = useState("");
  const [withContact, setWithContact] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function load() {
    const { data } = await db()
      .from("shares")
      .select("id,sent_to,include_contact,created_at,expires_at")
      .eq("person_id", person.id)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });
    setShares((data as Share[]) ?? []);
  }

  useEffect(() => {
    (async () => {
      const [{ data: s }, { data: o }] = await Promise.all([
        db()
          .from("shares")
          .select("id,sent_to,include_contact,created_at,expires_at")
          .eq("person_id", person.id)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false }),
        db().from("people").select("id,first_name,surname,gender,photo_path,phone,contact_phone,contact_name,contact_who").neq("gender", person.gender),
      ]);
      setShares((s as Share[]) ?? []);
      const list = (o as Other[]) ?? [];
      setOthers(list);
      const paths = list.map((x) => x.photo_path).filter((x): x is string => !!x);
      if (paths.length) {
        const { data: signed } = await db().storage.from("photos").createSignedUrls(paths, 600);
        const map: Record<string, string> = {};
        signed?.forEach((x) => {
          if (x.path && x.signedUrl) map[x.path] = x.signedUrl;
        });
        setFaces(map);
      }
    })();
  }, [person.id, person.gender]);

  const byId = Object.fromEntries(others.map((o) => [o.id, o]));

  async function make() {
    setBusy(true);
    setNote(null);
    try {
      // Photos stay private; the link carries its own 30-day pass to just these photos.
      const paths = person.photo_paths?.length ? person.photo_paths : person.photo_path ? [person.photo_path] : [];
      let urls: string[] = [];
      if (paths.length) {
        const { data: signed, error } = await db().storage.from("photos").createSignedUrls(paths, DAYS * 86400);
        if (error) throw error;
        urls = (signed ?? []).map((x) => x.signedUrl).filter((x): x is string => !!x);
      }
      const { error } = await db()
        .from("shares")
        .insert({ person_id: person.id, sent_to: forId || null, include_contact: withContact, photo_urls: urls.length ? urls : null });
      if (error) throw error;
      setMaking(false);
      setForId("");
      setWithContact(false);
      await load();
    } catch {
      setNote("Couldn't make the link. Check your signal and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff(id: string) {
    const { error } = await db().from("shares").delete().eq("id", id);
    if (error) setNote("Couldn't turn it off. Check your signal and try again.");
    else await load();
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setNote("Link copied.");
    } catch {
      setNote("Couldn't copy. Press and hold the link to copy it.");
    }
  }

  const their = person.gender === "male" ? "his" : "her";
  const messageFor = (to: Other | undefined, link: string) => {
    const greet = to ? (to.contact_who && to.contact_who !== "single" && to.contact_name ? to.contact_name : to.first_name) : "";
    return `Hi${greet ? ` ${greet}` : ""}, I thought you might like to meet ${person.first_name}. Here's ${their} profile. It's private, so please don't forward it: ${link}`;
  };

  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-1">
        <p className="flex flex-wrap items-center gap-2 font-bold">
          Share with a possible match
          <span className="rounded-full bg-cream px-2 py-0.5 text-xs font-bold text-wine">View only</span>
        </p>
        <p className="text-sm text-cream-muted">
          A view-only page to send to a possible match or their family. Nothing on it can be changed. Never includes your private notes, status, date of birth (only
          their age) or what they&apos;re looking for in detail. Each link works for {DAYS} days.
        </p>
      </div>

      {shares?.map((s) => {
        const link = shareLink(s.id);
        const to = s.sent_to ? byId[s.sent_to] : undefined;
        const phone = to ? to.contact_phone || to.phone : null;
        const message = messageFor(to, link);
        return (
          <div key={s.id} className="flex flex-col gap-2 rounded-xl border border-wine-line p-3">
            <p className="text-sm">
              <span className="font-bold">{to ? `For ${fullName(to)}` : "Link"}</span>
              <span className="text-cream-muted">
                {" "}
                · {s.include_contact ? "with" : "without"} contact details · until{" "}
                {new Date(s.expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </span>
            </p>
            <p className="break-all text-xs text-cream-muted">{link}</p>
            <div className="flex flex-wrap gap-2">
              {phone && (
                <a href={`https://wa.me/${phoneDigits(phone)}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="btn-primary flex items-center !min-h-11 text-sm">
                  Send on WhatsApp
                </a>
              )}
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button
                  type="button"
                  className="btn-ghost !min-h-11 text-sm"
                  onClick={() => navigator.share({ title: `${person.first_name}`, text: message.replace(`: ${link}`, ":"), url: link }).catch(() => {})}
                >
                  Share
                </button>
              )}
              <button type="button" className="btn-ghost !min-h-11 text-sm" onClick={() => copy(link)}>
                Copy link
              </button>
              <a href={link} target="_blank" rel="noreferrer" className="btn-ghost flex items-center !min-h-11 text-sm">
                Preview
              </a>
            </div>
            <button type="button" className="self-start text-sm text-cream-muted underline underline-offset-4" onClick={() => turnOff(s.id)}>
              Turn off this link
            </button>
          </div>
        );
      })}

      {making ? (
        <div className="flex flex-col gap-3 rounded-xl border border-wine-line p-3">
          <PersonSearch id="share-for" label="Who is it for? (optional)" placeholder="Who is it for? (optional)" people={others} photos={faces} value={forId} onChange={setForId} />
          <label className="flex min-h-12 cursor-pointer items-center gap-3 font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-wine" checked={withContact} onChange={(e) => setWithContact(e.target.checked)} />
            Include {person.first_name}&apos;s contact details
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={busy} className="btn-primary flex-1" onClick={make}>
              {busy ? "Making link…" : "Make link"}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setMaking(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn-ghost" onClick={() => setMaking(true)}>
          {shares?.length ? "Make another link" : "Make a share link"}
        </button>
      )}
      {note && (
        <p role="status" className="text-sm font-semibold text-blush">
          {note}
        </p>
      )}
    </div>
  );
}
