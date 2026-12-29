"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Zoom = { url: string; left: number; top: number; width: number; height: number; ox: number; oy: number };
const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
const mid = (t: TouchList) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });

/**
 * Swipe sideways through a person's photos on their card.
 * The swipe is handled here (not by the browser's own scrolling), because iPhone Safari
 * won't reliably scroll sideways inside a link. Up/down still scrolls the page, a tap still
 * opens the profile, and on a laptop small arrows appear on hover.
 * Pinching out with two fingers lifts the photo out and enlarges it under the fingers,
 * like Instagram; letting go springs it back.
 */
export function PhotoCarousel({ urls, className = "" }: { urls: string[]; className?: string }) {
  const [index, setIndex] = useState(0);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; id: number; horizontal: boolean | null } | null>(null);
  const width = useRef(1);
  const swiped = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<Zoom | null>(null);
  const zoomImg = useRef<HTMLImageElement>(null);
  const zoomBg = useRef<HTMLDivElement>(null);
  const pinch = useRef<{ d: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const pinchedAt = useRef(0);
  const indexRef = useRef(0);
  const urlsRef = useRef(urls);
  const hasPhotos = urls.length > 0;
  useEffect(() => {
    indexRef.current = index;
    urlsRef.current = urls;
  });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let frame = 0;
    let latest = { scale: 1, tx: 0, ty: 0 };
    const paint = () => {
      frame = 0;
      const img = zoomImg.current;
      if (img) {
        img.style.transition = "none";
        img.style.transform = `translate(${latest.tx}px, ${latest.ty}px) scale(${latest.scale})`;
      }
      if (zoomBg.current) {
        zoomBg.current.style.transition = "none";
        zoomBg.current.style.opacity = String(Math.min(0.7, (latest.scale - 1) * 0.7));
      }
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 2 || pinch.current) return;
      e.preventDefault();
      // Stop any swipe that the first finger began.
      start.current = null;
      setDx(0);
      setDragging(false);
      const r = el.getBoundingClientRect();
      const m = mid(e.touches);
      pinch.current = { d: dist(e.touches) || 1, x: m.x, y: m.y, ox: m.x - r.left, oy: m.y - r.top };
      latest = { scale: 1, tx: 0, ty: 0 };
      setZoom({ url: urlsRef.current[indexRef.current], left: r.left, top: r.top, width: r.width, height: r.height, ox: m.x - r.left, oy: m.y - r.top });
    };
    const onMove = (e: TouchEvent) => {
      const p = pinch.current;
      if (!p) return;
      e.preventDefault();
      if (e.touches.length < 2) return;
      const m = mid(e.touches);
      latest = { scale: Math.max(1, Math.min(4, dist(e.touches) / p.d)), tx: m.x - p.x, ty: m.y - p.y };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onEnd = (e: TouchEvent) => {
      if (!pinch.current || e.touches.length >= 2) return;
      pinch.current = null;
      pinchedAt.current = Date.now();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      const img = zoomImg.current;
      if (img) {
        img.style.transition = "transform 260ms cubic-bezier(.2,.8,.2,1)";
        img.style.transform = "translate(0px, 0px) scale(1)";
      }
      if (zoomBg.current) {
        zoomBg.current.style.transition = "opacity 260ms ease";
        zoomBg.current.style.opacity = "0";
      }
      setTimeout(() => setZoom(null), 270);
    };
    // Safari's own page zoom would fight the pinch.
    const noGesture = (e: Event) => e.preventDefault();
    el.addEventListener("touchstart", onStart, { passive: false });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    el.addEventListener("gesturestart", noGesture);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
      el.removeEventListener("gesturestart", noGesture);
      if (frame) cancelAnimationFrame(frame);
    };
    // Photos arrive after the card first draws, so attach once they're there.
  }, [hasPhotos]);

  if (urls.length === 0) return null;
  const many = urls.length > 1;
  const last = urls.length - 1;

  function go(e: React.MouseEvent, step: number) {
    e.preventDefault(); // stay on the list, don't open the profile
    e.stopPropagation();
    setIndex((i) => Math.max(0, Math.min(last, i + step)));
  }

  function end() {
    const s = start.current;
    start.current = null;
    if (!s?.horizontal) return;
    const threshold = Math.min(60, width.current * 0.18);
    if (dx < -threshold) setIndex((i) => Math.min(last, i + 1));
    else if (dx > threshold) setIndex((i) => Math.max(0, i - 1));
    setDx(0);
    setDragging(false);
  }

  return (
    <div
      ref={box}
      className={`group/photos relative aspect-[4/5] w-full overflow-hidden ${className}`}
      // Let the browser keep vertical scrolling; sideways movement and pinches come to us.
      style={{ touchAction: "pan-y" }}
      onPointerDown={(e) => {
        if (!e.isPrimary || pinch.current) {
          start.current = null; // a second finger: that's a pinch, not a swipe
          return;
        }
        swiped.current = false;
        if (!many || (e.pointerType === "mouse" && e.button !== 0)) return;
        width.current = e.currentTarget.clientWidth || 1;
        start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: null };
        swiped.current = false;
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s || s.id !== e.pointerId || pinch.current) return;
        const mx = e.clientX - s.x;
        const my = e.clientY - s.y;
        if (s.horizontal === null) {
          if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
          s.horizontal = Math.abs(mx) > Math.abs(my);
          if (!s.horizontal) {
            start.current = null; // it's a page scroll
            return;
          }
          swiped.current = true;
          setDragging(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            /* fine without capture */
          }
        }
        // Resist at the first and last photo.
        const edge = (index === 0 && mx > 0) || (index === last && mx < 0);
        setDx(edge ? mx / 3 : mx);
      }}
      onPointerUp={end}
      onPointerCancel={() => {
        start.current = null;
        setDx(0);
        setDragging(false);
      }}
      onClickCapture={(e) => {
        // A swipe or a pinch shouldn't also open the profile.
        if (swiped.current || Date.now() - pinchedAt.current < 400) {
          e.preventDefault();
          e.stopPropagation();
          swiped.current = false;
        }
      }}
    >
      <div
        className="flex h-full w-full"
        style={{
          visibility: zoom ? "hidden" : undefined,
          transform: `translateX(calc(${-index * 100}% + ${dx}px))`,
          transition: dragging ? "none" : "transform 280ms cubic-bezier(.2,.8,.2,1)",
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
            className="pointer-events-none h-full w-full shrink-0 select-none object-cover [-webkit-touch-callout:none]"
          />
        ))}
      </div>
      {zoom &&
        createPortal(
          <div className="pointer-events-none fixed inset-0 z-[60]" aria-hidden="true">
            <div ref={zoomBg} className="absolute inset-0 bg-black" style={{ opacity: 0 }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={zoomImg}
              src={zoom.url}
              alt=""
              className="absolute object-cover shadow-2xl"
              style={{
                left: zoom.left,
                top: zoom.top,
                width: zoom.width,
                height: zoom.height,
                transformOrigin: `${zoom.ox}px ${zoom.oy}px`,
              }}
            />
          </div>,
          document.body,
        )}
      {many && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5" aria-hidden="true">
            {urls.map((u, i) => (
              <span
                key={u}
                className={`h-1.5 rounded-full shadow-[0_0_3px_rgba(0,0,0,.45)] transition-all ${i === index ? "w-4 bg-cream" : "w-1.5 bg-cream/55"}`}
              />
            ))}
          </div>
          <span className="sr-only">
            Photo {index + 1} of {urls.length}
          </span>
          {index > 0 && (
            <button
              type="button"
              aria-label="Previous photo"
              onClick={(e) => go(e, -1)}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute left-1.5 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-wine/70 text-cream opacity-0 transition group-hover/photos:opacity-100 md:flex"
            >
              ‹
            </button>
          )}
          {index < last && (
            <button
              type="button"
              aria-label="Next photo"
              onClick={(e) => go(e, 1)}
              onPointerDown={(e) => e.stopPropagation()}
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
