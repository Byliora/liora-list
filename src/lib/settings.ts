"use client";

import { useEffect, useState } from "react";
import { db } from "./supabase";

export type Settings = {
  people_view: "cards" | "list";
  hide_on_hold: boolean;
  default_country: string | null;
  form_enabled: boolean;
  /** The secret part of the public form's link. Made by the database. */
  form_token: string | null;
};

export const DEFAULT_SETTINGS: Settings = {
  people_view: "cards",
  hide_on_hold: true,
  default_country: null,
  form_enabled: false,
  form_token: null,
};

const COLUMNS = "people_view,hide_on_hold,default_country,form_enabled,form_token";
let cache: Settings | null = null;

async function fetchSettings(): Promise<Settings> {
  const { data } = await db().from("settings").select(COLUMNS).maybeSingle();
  return { ...DEFAULT_SETTINGS, ...(data ?? {}) };
}

/** Liora's settings, stored in the database (one row for her account). Falls back to defaults. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>(cache ?? DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(cache !== null);

  useEffect(() => {
    if (cache) return;
    fetchSettings().then((s) => {
      cache = s;
      setSettings(s);
      setLoaded(true);
    });
  }, []);

  /** Saves only the fields given; the database fills in anything new (such as the form link). */
  async function save(patch: Partial<Settings>): Promise<boolean> {
    setSettings((s) => ({ ...s, ...patch }));
    const { data, error } = await db().from("settings").upsert(patch, { onConflict: "owner_id" }).select(COLUMNS).single();
    if (error) return false;
    cache = { ...DEFAULT_SETTINGS, ...data };
    setSettings(cache);
    return true;
  }

  return { settings, loaded, save };
}

export function formLink(token: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/apply/?t=${token}`;
}

/** A person's own private link to check and update their profile. */
export function updateLink(token: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/apply/?e=${token}`;
}

/** A read-only link to a profile, for a potential match. */
export function shareLink(id: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/share/?s=${id}`;
}
