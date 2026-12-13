"use client";

import { useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { cropToJpeg } from "@/lib/photo";

/**
 * Full-screen crop step shown after picking a photo. Drag to move, pinch or use the
 * slider to zoom. The frame is 4:5, the same shape as the photo cards.
 */
export function PhotoCropper({
  source,
  step,
  onDone,
  onCancel,
}: {
  source: Blob;
  step?: string;
  onDone: (cropped: Blob) => void;
  onCancel: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const u = URL.createObjectURL(source);
    setUrl(u); // eslint-disable-line react-hooks/set-state-in-effect
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    return () => URL.revokeObjectURL(u);
  }, [source]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  async function done() {
    if (!area) return;
    setBusy(true);
    try {
      onDone(await cropToJpeg(source, area));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1a0409]" role="dialog" aria-modal="true" aria-label="Crop photo">
      <div className="flex items-center justify-between px-[max(16px,env(safe-area-inset-left))] pb-3 pt-[max(14px,env(safe-area-inset-top))]">
        <button type="button" onClick={onCancel} className="min-h-11 px-2 text-cream-muted underline underline-offset-4">
          Cancel
        </button>
        <p className="font-display text-2xl italic text-blush">Crop photo{step ? ` ${step}` : ""}</p>
        <span className="w-16" />
      </div>
      <div className="relative min-h-0 flex-1">
        {url && (
          <Cropper
            image={url}
            crop={crop}
            zoom={zoom}
            minZoom={1}
            maxZoom={4}
            aspect={4 / 5}
            showGrid={false}
            objectFit="contain"
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, px) => setArea(px)}
            style={{ cropAreaStyle: { border: "2px solid #f6c9cf", borderRadius: 16, color: "rgba(26,4,9,0.72)" } }}
          />
        )}
      </div>
      <div className="flex flex-col gap-3 px-[max(16px,env(safe-area-inset-left))] pb-[max(16px,env(safe-area-inset-bottom))] pt-4">
        <label className="flex items-center gap-3 text-sm text-cream-muted">
          <span aria-hidden="true">−</span>
          <input
            id="crop-zoom"
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="liora-range flex-1"
            aria-label="Zoom"
          />
          <span aria-hidden="true">+</span>
        </label>
        <p className="text-center text-sm text-cream-muted">Drag to move · pinch or slide to zoom</p>
        <button type="button" disabled={!area || busy} onClick={done} className="btn-primary">
          {busy ? "Cropping…" : "Use photo"}
        </button>
      </div>
    </div>
  );
}
