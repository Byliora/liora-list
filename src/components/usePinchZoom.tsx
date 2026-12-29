"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

type Zoom = { url: string; left: number; top: number; width: number; height: number; ox: number; oy: number };
const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
const mid = (t: TouchList) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });

/**
 * Instagram-style pinch: two fingers pinching out on `ref` lift the photo out, enlarge it
 * under the fingers and follow them; letting go springs it back. Returns the overlay to
 * render, whether a pinch is happening, and whether one just ended (to skip the tap).
 */
export function usePinchZoom({
  ref,
  enabled,
  getUrl,
  onStart,
  imgClassName = "",
}: {
  ref: RefObject<HTMLElement | null>;
  enabled: boolean;
  getUrl: () => string | undefined;
  onStart?: () => void;
  imgClassName?: string;
}): { overlay: ReactNode; zooming: boolean; pinching: RefObject<boolean>; justPinched: () => boolean } {
  const [zoom, setZoom] = useState<Zoom | null>(null);
  const zoomImg = useRef<HTMLImageElement>(null);
  const zoomBg = useRef<HTMLDivElement>(null);
  const pinching = useRef(false);
  const pinchedAt = useRef(0);
  const cb = useRef({ getUrl, onStart });
  useEffect(() => {
    cb.current = { getUrl, onStart };
  });

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let frame = 0;
    let p: { d: number; x: number; y: number; max: number } | null = null;
    let latest = { scale: 1, tx: 0, ty: 0 };
    const paint = () => {
      frame = 0;
      if (zoomImg.current) {
        zoomImg.current.style.transition = "none";
        zoomImg.current.style.transform = `translate(${latest.tx}px, ${latest.ty}px) scale(${latest.scale})`;
      }
      if (zoomBg.current) {
        zoomBg.current.style.transition = "none";
        zoomBg.current.style.opacity = String(Math.min(0.7, ((latest.scale - 1) / Math.max(1, p ? p.max / 4 : 1)) * 0.7));
      }
    };
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2 || p) return;
      const url = cb.current.getUrl();
      if (!url) return;
      e.preventDefault();
      cb.current.onStart?.();
      const r = el.getBoundingClientRect();
      const m = mid(e.touches);
      // Small photos may grow further, so a thumbnail can still fill the screen.
      p = { d: dist(e.touches) || 1, x: m.x, y: m.y, max: Math.max(4, (window.innerWidth * 1.6) / (r.width || 1)) };
      pinching.current = true;
      latest = { scale: 1, tx: 0, ty: 0 };
      setZoom({ url, left: r.left, top: r.top, width: r.width, height: r.height, ox: m.x - r.left, oy: m.y - r.top });
    };
    const move = (e: TouchEvent) => {
      if (!p) return;
      e.preventDefault();
      if (e.touches.length < 2) return;
      const m = mid(e.touches);
      latest = { scale: Math.max(1, Math.min(p.max, dist(e.touches) / p.d)), tx: m.x - p.x, ty: m.y - p.y };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const end = (e: TouchEvent) => {
      if (!p || e.touches.length >= 2) return;
      p = null;
      pinching.current = false;
      pinchedAt.current = Date.now();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (zoomImg.current) {
        zoomImg.current.style.transition = "transform 260ms cubic-bezier(.2,.8,.2,1)";
        zoomImg.current.style.transform = "translate(0px, 0px) scale(1)";
      }
      if (zoomBg.current) {
        zoomBg.current.style.transition = "opacity 260ms ease";
        zoomBg.current.style.opacity = "0";
      }
      setTimeout(() => setZoom(null), 270);
    };
    // Safari's own page zoom would fight the pinch.
    const noGesture = (e: Event) => e.preventDefault();
    el.addEventListener("touchstart", start, { passive: false });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    el.addEventListener("gesturestart", noGesture);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
      el.removeEventListener("gesturestart", noGesture);
      if (frame) cancelAnimationFrame(frame);
    };
    // Photos often arrive after the first draw, so (re)attach once they're there.
  }, [ref, enabled]);

  const overlay = zoom
    ? createPortal(
        <div className="pointer-events-none fixed inset-0 z-[60]" aria-hidden="true">
          <div ref={zoomBg} className="absolute inset-0 bg-black" style={{ opacity: 0 }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={zoomImg}
            src={zoom.url}
            alt=""
            className={`absolute object-cover shadow-2xl ${imgClassName}`}
            style={{ left: zoom.left, top: zoom.top, width: zoom.width, height: zoom.height, transformOrigin: `${zoom.ox}px ${zoom.oy}px` }}
          />
        </div>,
        document.body,
      )
    : null;

  return { overlay, zooming: !!zoom, pinching, justPinched: () => Date.now() - pinchedAt.current < 400 };
}

/** A single photo (e.g. a list thumbnail) that can be pinched to enlarge. */
export function PinchImg({ src, className = "" }: { src: string; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const { overlay, zooming, justPinched } = usePinchZoom({ ref: box, enabled: !!src, getUrl: () => src, imgClassName: "rounded-2xl" });
  return (
    <span
      ref={box}
      className={`relative block shrink-0 overflow-hidden ${className}`}
      style={{ touchAction: "pan-y" }}
      onClickCapture={(e) => {
        if (justPinched()) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" draggable={false} className="h-full w-full select-none object-cover [-webkit-touch-callout:none]" style={{ visibility: zooming ? "hidden" : undefined }} />
      {overlay}
    </span>
  );
}
