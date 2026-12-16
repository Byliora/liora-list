"use client";

import { useEffect, useState } from "react";
import { db } from "./supabase";

/** Waiting submissions: new people from the open form, and updates from personal links. */
export type Pending = { total: number; updates: number; fresh: number };

let current: Pending = { total: 0, updates: 0, fresh: 0 };
const listeners = new Set<(p: Pending) => void>();
let inflight: Promise<void> | null = null;

/** Re-check the inbox; every screen using usePending updates together. */
export function refreshPending(): Promise<void> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const { data, error } = await db().from("submissions").select("person_id");
      if (error) return;
      const rows = (data ?? []) as { person_id: string | null }[];
      const updates = rows.filter((r) => r.person_id).length;
      current = { total: rows.length, updates, fresh: rows.length - updates };
      listeners.forEach((l) => l(current));
      // The home-screen icon badge, where the phone allows it.
      try {
        const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
        if (current.total) await nav.setAppBadge?.(current.total);
        else await nav.clearAppBadge?.();
      } catch {
        /* not supported: fine */
      }
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export function usePending(): Pending {
  const [p, setP] = useState<Pending>(current);
  useEffect(() => {
    listeners.add(setP);
    refreshPending();
    const again = () => {
      if (document.visibilityState === "visible") refreshPending();
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("focus", again);
    const timer = window.setInterval(again, 60_000);
    return () => {
      listeners.delete(setP);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("focus", again);
      window.clearInterval(timer);
    };
  }, []);
  return p;
}

export function pendingText(p: Pending): string {
  const parts = [
    p.updates ? `${p.updates} profile ${p.updates === 1 ? "update" : "updates"}` : "",
    p.fresh ? `${p.fresh} new ${p.fresh === 1 ? "form" : "forms"}` : "",
  ].filter(Boolean);
  return `${parts.join(" and ")} to review`;
}
