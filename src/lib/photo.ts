/**
 * Resize to max 1200px and re-encode as JPEG. Re-encoding through a canvas drops
 * all photo metadata (including GPS location). iPhone HEIC photos are converted
 * by Safari when picked, and createImageBitmap decodes them where supported.
 */
export async function prepareJpeg(file: File, max = 1200, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process the photo");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
  if (!blob) throw new Error("Could not process the photo");
  return blob;
}

/** Cut out the chosen area (in the source image's pixels) and save it as a JPEG, at most `max` px tall. */
export async function cropToJpeg(
  src: Blob,
  area: { x: number; y: number; width: number; height: number },
  max = 1200,
  quality = 0.85,
): Promise<Blob> {
  const bitmap = await createImageBitmap(src);
  const scale = Math.min(1, max / area.height);
  const w = Math.round(area.width * scale);
  const h = Math.round(area.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not crop the photo");
  ctx.fillStyle = "#7b0323"; // fills any area outside the photo when zoomed out
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, area.x, area.y, area.width, area.height, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
  if (!blob) throw new Error("Could not crop the photo");
  return blob;
}
