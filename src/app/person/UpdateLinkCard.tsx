"use client";

import { useState } from "react";
import { db } from "@/lib/supabase";
import { updateLink } from "@/lib/settings";
import { phoneDigits } from "@/lib/people";

const DAYS = 30;

/** Send someone a private link to their own form, filled in with what Liora has, to check and add to. */
export function UpdateLinkCard({
  personId,
  token,
  tokenAt,
  greetName,
  firstName,
  phone,
  onChange,
}: {
  personId: string;
  token: string | null;
  tokenAt: string | null;
  /** Who the message says hello to. */
  greetName: string;
  /** The person the form is about. */
  firstName: string;
  phone: string | null;
  onChange: (token: string | null, at: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const expires = token && tokenAt ? new Date(new Date(tokenAt).getTime() + DAYS * 86400000) : null;
  // eslint-disable-next-line react-hooks/purity -- comparing with the clock is fine for a label
  const live = !!expires && expires.getTime() > Date.now();
  const link = token ? updateLink(token) : "";
  const whose = greetName === firstName ? "your" : `${firstName}'s`;
  const message = `Hi ${greetName}, here's ${whose} private form from Liora with the details she has so far. Please check them and add anything missing: ${link}`;

  async function make() {
    setBusy(true);
    setNote(null);
    const t = crypto.randomUUID();
    const at = new Date().toISOString();
    const { error } = await db().from("people").update({ edit_token: t, edit_token_at: at }).eq("id", personId);
    setBusy(false);
    if (error) {
      setNote("Couldn't make the link. Check your signal and try again.");
      return;
    }
    onChange(t, at);
  }

  async function turnOff() {
    setBusy(true);
    const { error } = await db().from("people").update({ edit_token: null, edit_token_at: null }).eq("id", personId);
    setBusy(false);
    if (error) {
      setNote("Couldn't turn it off. Check your signal and try again.");
      return;
    }
    setNote("Link turned off.");
    onChange(null, null);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNote("Link copied.");
    } catch {
      setNote("Couldn't copy. Press and hold the link to copy it.");
    }
  }

  async function share() {
    try {
      await navigator.share({ title: "Your form for Liora", text: message.replace(`: ${link}`, ":"), url: link });
    } catch {
      /* closed the share sheet */
    }
  }

  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-1">
        <p className="flex flex-wrap items-center gap-2 font-bold">
          Ask them to update their details
          <span className="rounded-full border border-blush px-2 py-0.5 text-xs font-bold text-blush">They can edit</span>
        </p>
        <p className="text-sm text-cream-muted">
          Only for {firstName} (or their parent), never for a match. A private link to their own form, filled in with what you have,
          so they can check it and add anything missing. Changes come to your Submissions for you to approve. It works once, for{" "}
          {DAYS} days.
        </p>
      </div>
      {live ? (
        <>
          <p className="break-all rounded-lg border border-wine-line px-3 py-2 text-sm" aria-label="Their link">
            {link}
          </p>
          <div className="flex flex-wrap gap-2">
            {phone && (
              <a href={`https://wa.me/${phoneDigits(phone)}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="btn-primary flex items-center">
                Send on WhatsApp
              </a>
            )}
            {typeof navigator !== "undefined" && "share" in navigator && (
              <button type="button" className={phone ? "btn-ghost" : "btn-primary"} onClick={share}>
                Share
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={copy}>
              Copy link
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 text-sm text-cream-muted">
            <span>Works until {expires!.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
            <button type="button" disabled={busy} className="min-h-11 underline underline-offset-4" onClick={turnOff}>
              Turn off link
            </button>
          </div>
        </>
      ) : (
        <button type="button" disabled={busy} className="btn-ghost" onClick={make}>
          {busy ? "Making link…" : token ? "Make a new link (the last one ran out)" : `Make ${firstName}'s update link`}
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
