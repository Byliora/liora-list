"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthGate } from "@/components/AuthGate";
import { Shell, signOut } from "@/components/Shell";
import { Star } from "@/components/Star";
import { db } from "@/lib/supabase";
import { COUNTRIES, toCsv } from "@/lib/people";
import { formLink, useSettings } from "@/lib/settings";
import { PERSONAL_NOTE } from "@/lib/note";

function download(name: string, csv: string) {
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function Toggle({ id, checked, onChange, label, hint }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-4">
      <span className="flex flex-col">
        <span className="font-semibold">{label}</span>
        <span className="text-sm text-cream-muted">{hint}</span>
      </span>
      <span className="relative inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-8 w-14 rounded-full border-2 border-wine-line bg-wine transition peer-checked:border-cream peer-checked:bg-cream peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-blush" />
        <span className="absolute left-1 top-1 h-6 w-6 rounded-full bg-cream-muted transition peer-checked:translate-x-6 peer-checked:bg-wine" />
      </span>
    </label>
  );
}

function SettingsCard() {
  const { settings, loaded, save } = useSettings();
  const [note, setNote] = useState<string | null>(null);
  async function update(patch: Parameters<typeof save>[0]) {
    const ok = await save(patch);
    setNote(ok ? "Saved." : "Couldn't save that setting. Check your signal and try again.");
  }
  return (
    <section className="card flex flex-col gap-4 p-4">
      <h2 className="text-lg font-bold">Settings</h2>
      <fieldset className="flex flex-col gap-2" disabled={!loaded}>
        <legend className="mb-1 font-semibold">Show People as</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["cards", "list"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={settings.people_view === v}
              onClick={() => update({ people_view: v })}
              className={`min-h-12 rounded-xl border-2 font-bold ${settings.people_view === v ? "border-cream bg-cream text-wine" : "border-wine-line"}`}
            >
              {v === "cards" ? "Cards" : "List"}
            </button>
          ))}
        </div>
      </fieldset>
      <Toggle
        id="hide-on-hold"
        checked={settings.hide_on_hold}
        onChange={(v) => update({ hide_on_hold: v })}
        label="Leave “On hold” out of matches"
        hint="People on hold won't appear in Possible matches."
      />
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Default country for new people</span>
        <select id="default-country" className="field" value={settings.default_country ?? ""} onChange={(e) => update({ default_country: e.target.value || null })}>
          <option value="">None</option>
          {COUNTRIES.filter((c) => c !== "Other").map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {note && (
        <p role="status" className="text-sm text-blush">
          {note}
        </p>
      )}
    </section>
  );
}

function FormCard() {
  const { settings, loaded, save } = useSettings();
  const [pending, setPending] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [confirmNew, setConfirmNew] = useState(false);

  useEffect(() => {
    db()
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .then(({ count }) => setPending(count ?? 0));
  }, []);

  const link = settings.form_token ? formLink(settings.form_token) : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNote("Link copied.");
    } catch {
      setNote("Couldn't copy. Press and hold the link to copy it instead.");
    }
  }
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "By Liora", text: "Please fill in your details for Liora:", url: link });
        return;
      } catch {
        return; // she cancelled
      }
    }
    copy();
  }
  async function newLink() {
    const ok = await save({ form_token: crypto.randomUUID() });
    setConfirmNew(false);
    setNote(ok ? "New link made. The old link no longer works." : "Couldn't make a new link. Check your signal and try again.");
  }

  return (
    <section className="card flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Your By Liora form</h2>
        <Link href="/submissions" className="flex min-h-10 items-center gap-2 rounded-full border-2 border-blush px-3 text-sm font-bold">
          Submissions
          {pending ? <span className="rounded-full bg-cream px-2 text-wine">{pending}</span> : null}
        </Link>
      </div>
      <p className="text-sm text-cream-muted">
        A form singles or their parents can fill in themselves. What they send waits in Submissions until you approve it. They can&apos;t see anything else.
      </p>
      <Toggle
        id="form-enabled"
        checked={settings.form_enabled}
        onChange={async (v) => {
          if (!loaded) return;
          const ok = await save({ form_enabled: v });
          setNote(ok ? (v ? "Form switched on." : "Form switched off. The link now says it's closed.") : "Couldn't save. Check your signal and try again.");
        }}
        label="Form switched on"
        hint="Switch off any time; the link then shows that it's closed."
      />
      {settings.form_enabled && link && (
        <div className="flex flex-col gap-2">
          <span className="break-all rounded-lg border border-wine-line bg-wine px-3 py-2 text-sm text-cream-muted select-all">{link}</span>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-primary" onClick={share}>
              Share link
            </button>
            <button type="button" className="btn-ghost" onClick={copy}>
              Copy link
            </button>
          </div>
          {confirmNew ? (
            <div className="flex flex-col gap-2 rounded-xl bg-cream p-3 text-wine">
              <p className="font-semibold">Make a new link? Anyone with the old link won&apos;t be able to use it any more.</p>
              <div className="flex gap-2">
                <button type="button" className="min-h-11 rounded-lg bg-wine px-4 font-bold text-cream" onClick={newLink}>
                  Make new link
                </button>
                <button type="button" className="min-h-11 rounded-lg border-2 border-wine px-4 font-bold" onClick={() => setConfirmNew(false)}>
                  Keep this one
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="self-start text-sm text-cream-muted underline underline-offset-4" onClick={() => setConfirmNew(true)}>
              Make a new link (stops the old one working)
            </button>
          )}
        </div>
      )}
      {note && (
        <p role="status" className="text-sm text-blush">
          {note}
        </p>
      )}
    </section>
  );
}

function PasswordCard() {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (pw.length < 8) return setMsg({ ok: false, text: "Use at least 8 characters." });
    if (pw !== pw2) return setMsg({ ok: false, text: "The two passwords don't match. Type them again." });
    setBusy(true);
    const { error } = await db().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      setMsg({
        ok: false,
        text: /same|different/i.test(error.message)
          ? "That's your current password. Choose a new one."
          : /weak|short|characters/i.test(error.message)
            ? "That password is too easy to guess. Try a longer one."
            : "Couldn't change your password. Check your signal and try again.",
      });
      return;
    }
    setPw("");
    setPw2("");
    setMsg({ ok: true, text: "Password changed. Use the new one next time you sign in." });
  }

  return (
    <form onSubmit={submit} className="card flex flex-col gap-3 p-4">
      <h2 className="text-lg font-bold">Change password</h2>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-cream-muted">New password</span>
        <input id="new-password" type={show ? "text" : "password"} autoComplete="new-password" className="field" value={pw} onChange={(e) => setPw(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm text-cream-muted">Type it again</span>
        <input id="new-password-2" type={show ? "text" : "password"} autoComplete="new-password" className="field" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm text-cream-muted">
        <input id="show-password" type="checkbox" className="h-5 w-5 accent-cream" checked={show} onChange={(e) => setShow(e.target.checked)} />
        Show passwords
      </label>
      <p className="text-sm text-cream-muted">At least 8 characters. A short phrase is easiest to remember, e.g. three words with a number.</p>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "font-semibold text-blush" : "rounded-lg bg-cream px-3 py-2 font-semibold text-wine"}>
          {msg.text}
        </p>
      )}
      <button type="submit" disabled={busy || !pw} className="btn-primary">
        {busy ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}

function More() {
  const [status, setStatus] = useState<string | null>(null);

  async function exportAll() {
    setStatus("Preparing…");
    const [{ data: people, error: e1 }, { data: ideas, error: e2 }] = await Promise.all([
      db().from("people").select("*").order("surname"),
      db().from("ideas").select("*").order("created_at"),
    ]);
    if (e1 || e2) {
      setStatus("Couldn't export. Check your signal and try again.");
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    download(`Liora List people ${stamp}.csv`, toCsv(people ?? []));
    if (ideas && ideas.length) download(`Liora List ideas ${stamp}.csv`, toCsv(ideas));
    setStatus(`Exported ${people?.length ?? 0} people and ${ideas?.length ?? 0} ideas.`);
  }

  return (
    <Shell title="More">
      <section aria-label={`A note from ${PERSONAL_NOTE.signature}`} className="relative overflow-hidden rounded-2xl border border-blush/40 bg-[linear-gradient(160deg,var(--wine-band),var(--wine-card))] px-5 pb-5 pt-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(246,201,207,.25)_0%,transparent_70%)]" />
        <Star className="absolute right-5 top-5 h-5 w-5 text-blush" />
        <div className="relative flex flex-col gap-3 font-display text-xl italic leading-snug text-cream">
          <p className="text-2xl text-blush">{PERSONAL_NOTE.greeting}</p>
          {PERSONAL_NOTE.body.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p className="self-end pr-2 text-2xl text-blush">{PERSONAL_NOTE.signature}</p>
        </div>
      </section>

      <Link href="/mazal-tov" className="card relative flex items-center justify-between gap-3 overflow-hidden p-4 active:opacity-80">
        <span className="flex flex-col">
          <span className="font-display text-3xl italic text-blush">Mazal tov wall</span>
          <span className="text-sm text-cream-muted">Every couple brought together</span>
        </span>
        <Star className="h-8 w-8 shrink-0 text-blush" />
      </Link>

      <FormCard />
      <SettingsCard />
      <PasswordCard />

      <section className="card flex flex-col gap-3 p-4">
        <h2 className="text-lg font-bold">Back up your list</h2>
        <p className="text-cream-muted">
          Downloads everything as spreadsheet files, including private notes. Keep them somewhere safe, such as your password
          manager or a private folder, and don&apos;t send them to anyone. Doing this once a week is a good habit.
        </p>
        <button type="button" className="btn-primary" onClick={exportAll}>
          Download spreadsheet
        </button>
        {status && (
          <p role="status" className="text-blush">
            {status}
          </p>
        )}
      </section>

      <section className="card flex flex-col gap-2 p-4">
        <h2 className="text-lg font-bold">Put it on your home screen</h2>
        <ol className="list-decimal space-y-1 pl-5 text-cream-muted">
          <li>Open this page in Safari on your iPhone.</li>
          <li>Tap the Share button (the square with an arrow).</li>
          <li>Scroll down and tap &ldquo;Add to Home Screen&rdquo;, then &ldquo;Add&rdquo;.</li>
        </ol>
      </section>

      <button type="button" className="btn-ghost" onClick={() => signOut()}>
        Sign out
      </button>
    </Shell>
  );
}

export default function Page() {
  return (
    <AuthGate>
      <More />
    </AuthGate>
  );
}
