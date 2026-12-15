"use client";

import { useRef, useState } from "react";

/**
 * Swipe sideways through a person's photos on their card. A tap still opens the profile;
 * on a laptop, small arrows appear on hover.
 */
export function PhotoCarousel({ urls, className = "" }: { urls: string[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  if (urls.length === 0) return null;

  function go(e: React.MouseEvent, step: number) {
    e.preventDefault(); // stay on the list, don't open the profile
    e.stopPropagation();
    const el = ref.current;
    if (!el) return;
    const next = Math.max(0, Math.min(urls.length - 1, index + step));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  }

  return (
    <div className={`group/photos relative ${className}`}>
      <div
        ref={ref}
        className="flex aspect-[4/5] w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / el.clientWidth);
          if (i !== index) setIndex(i);
        }}
      >
        {urls.map((u, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={u}
            src={u}
            alt=""
            draggable={false}
            loading={i === 0 ? "eager" : "lazy"}
            className="h-full w-full shrink-0 snap-center snap-always object-cover"
          />
        ))}
      </div>
      {urls.length > 1 && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5" aria-hidden="true">
            {urls.map((u, i) => (
              <span
                key={u}
                className={`h-1.5 rounded-full shadow-[0_0_3px_rgba(0,0,0,.45)] transition-all ${i === index ? "w-4 bg-cream" : "w-1.5 bg-cream/55"}`}
              />
            ))}
          </div>
          <span className="sr-only">{urls.length} photos, swipe to see more</span>
          {index > 0 && (
            <button
              type="button"
              aria-label="Previous photo"
              onClick={(e) => go(e, -1)}
              className="absolute left-1.5 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-wine/70 text-cream opacity-0 transition group-hover/photos:opacity-100 md:flex"
            >
              ‹
            </button>
          )}
          {index < urls.length - 1 && (
            <button
              type="button"
              aria-label="Next photo"
              onClick={(e) => go(e, 1)}
              className="absolute right-1.5 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-wine/70 text-cream opacity-0 transition group-hover/photos:opacity-100 md:flex"
            >
              ›
            </button>
          )}
        </>
      )}
    </div>
  );
}
