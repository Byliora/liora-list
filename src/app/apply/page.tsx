"use client";

import { Suspense } from "react";
import { ApplyForm } from "./ApplyForm";

// Public page: no login. Visitors can only send a form; they can't see anything.
export default function Page() {
  return (
    <Suspense fallback={<p className="p-6 text-cream-muted">Loading…</p>}>
      <ApplyForm />
    </Suspense>
  );
}
