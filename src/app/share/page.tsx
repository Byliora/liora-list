"use client";

import { Suspense } from "react";
import { SharedProfile } from "./SharedProfile";

// Public page: no login. Shows one profile, read-only, if the link is live.
export default function Page() {
  return (
    <Suspense fallback={<p className="p-6 text-cream-muted">Loading…</p>}>
      <SharedProfile />
    </Suspense>
  );
}
