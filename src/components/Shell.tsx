"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { db } from "@/lib/supabase";
import { Wordmark } from "./Wordmark";
import { DemoBanner } from "./DemoBanner";
import { BackButton } from "./BackButton";
import { pendingText, usePending } from "@/lib/pending";

const NAV = [
  { href: "/", label: "People" },
  { href: "/ideas", label: "Ideas" },
  { href: "/more", label: "More" },
];

export function Shell({
  title,
  titleAfter,
  action,
  back,
  children,
}: {
  title: string;
  /** Shown right after the title, e.g. the private Gold dot. */
  titleAfter?: ReactNode;
  action?: ReactNode;
  back?: { href: string; label: string };
  children: ReactNode;
}) {
  const path = usePathname();
  const pending = usePending();
  const onInbox = path.startsWith("/submissions");
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-wine-line bg-wine-band px-[max(16px,env(safe-area-inset-left))] pb-3 pt-[max(12px,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <Wordmark className="text-2xl" />
          {action}
        </div>
        <DemoBanner className="mx-auto mt-2 max-w-2xl" />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 pb-28 pt-4">
        {back && <BackButton href={back.href} label={back.label} />}
        <h1 className="font-display text-3xl italic text-blush">
          {title}
          {titleAfter}
        </h1>
        {pending.total > 0 && !onInbox && (
          <Link
            href="/submissions"
            className="flex items-center justify-between gap-3 rounded-2xl bg-cream px-4 py-3 font-bold text-wine active:opacity-80"
          >
            <span className="flex items-center gap-3">
              <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-[#d7263d] px-2 text-sm text-white">{pending.total}</span>
              {pendingText(pending)}
            </span>
            <span aria-hidden="true">›</span>
          </Link>
        )}
        {children}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-wine-line bg-wine-band pb-[max(8px,env(safe-area-inset-bottom))]">
        <div className="mx-auto grid max-w-2xl grid-cols-3">
          {NAV.map((n) => {
            const on =
              n.href === "/"
                ? path === "/" || path.startsWith("/person")
                : n.href === "/more"
                  ? path.startsWith("/more") || path.startsWith("/mazal-tov") || path.startsWith("/submissions")
                  : path.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`flex min-h-14 items-center justify-center text-base ${on ? "font-bold text-blush" : "text-cream-muted"}`}
                aria-current={on ? "page" : undefined}
              >
                <span className="relative">
                  {n.label}
                  {n.href === "/more" && pending.total > 0 && (
                    <span className="absolute -right-5 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#d7263d] px-1 text-xs font-bold text-white">
                      {pending.total}
                      <span className="sr-only"> to review</span>
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export async function signOut() {
  await db().auth.signOut();
}
