import "server-only";

import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { VehicleImage } from "@/lib/types";

/**
 * Vehicle photos.
 *
 * `.photo-library.json` (built by scripts/photo-library/build-manifest.py) maps
 * each vehicle slug to its photos. The files live in the Supabase Storage bucket
 * PHOTO_BUCKET (uploaded by scripts/photo-library/upload-to-supabase.mjs) and are
 * served by /api/photos/[slug]/[n].
 */
interface PhotoManifest {
  [slug: string]: { vehicleId: string; name: string; photos: { path: string; label: string }[] };
}

export const PHOTO_BUCKET = "demo-photos";

// Re-read whenever the file changes, so a rebuilt manifest takes effect without a restart.
let cached: { mtimeMs: number; data: PhotoManifest | null } | undefined;

/**
 * Object key in the bucket for a manifest path, e.g.
 * "photo-library/cars/Toyota/Glanza/colour_CAFÉ-WHITE.jpg" -> "cars/toyota/glanza/colour-cafe-white.webp".
 * Must stay identical to storageKey() in scripts/photo-library/upload-to-supabase.mjs.
 */
export function photoStorageKey(manifestPath: string) {
  const slug = (s: string) =>
    s
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const parts = manifestPath.replace(/\\/g, "/").replace(/^photo-library\//, "").split("/");
  const file = parts.pop() ?? "";
  return [...parts.map(slug), `${slug(file.replace(/\.[^.]+$/, ""))}.webp`].join("/");
}

export function getPhotoManifest(): PhotoManifest | null {
  const file = path.join(process.cwd(), ".photo-library.json");
  let mtimeMs = -1;
  try {
    mtimeMs = statSync(file).mtimeMs;
  } catch {
    // missing file: no photos
  }
  if (cached?.mtimeMs === mtimeMs) return cached.data;
  let data: PhotoManifest | null = null;
  if (mtimeMs >= 0) {
    try {
      data = JSON.parse(readFileSync(file, "utf8")) as PhotoManifest;
    } catch {
      data = null;
    }
  }
  cached = { mtimeMs, data };
  return data;
}

/** The vehicle's photos from the manifest when available; otherwise its own images. */
export function withPhotos(slug: string, images: VehicleImage[]): VehicleImage[] {
  const entry = getPhotoManifest()?.[slug];
  if (!entry?.photos.length) return images;
  return entry.photos.map((p, i) => ({
    id: `photo-${slug}-${i}`,
    vehicle_id: entry.vehicleId,
    variant_id: null,
    storage_path: null,
    external_url: `/api/photos/${encodeURIComponent(slug)}/${i}`,
    alt_text: i === 0 ? entry.name : `${entry.name} — ${p.label}`,
    attribution: null,
    is_placeholder: false,
    sort_order: i,
  }));
}

function colourKey(name: string) {
  return name
    .toLowerCase()
    .replace(/balck/g, "black")
    .replace(/\(.*?\)/g, "")
    .replace(/(with|and)?[\s-]*(dual|single)[\s-]*ton(e)?.*$/, "")
    .replace(/[^a-z]/g, "");
}

/**
 * Colour photos (files named `colour_*`) matched to the vehicle's paint
 * names, as { colourName: url }.
 */
export function colourPhotos(slug: string, colourNames: string[]): Record<string, string> {
  const entry = getPhotoManifest()?.[slug];
  if (!entry) return {};
  // Two-tone paints ("with black roof", "dual tone", "+ black") should match two-tone photos.
  const twoTone = (s: string) => /\bwith\b|roof|dual|\+/i.test(s);
  const swatches = entry.photos
    .map((p, i) => ({ key: colourKey(p.label), two: twoTone(p.label), file: path.basename(p.path).toLowerCase(), i }))
    .filter((p) => p.file.startsWith("colour_") && p.key);
  const out: Record<string, string> = {};
  for (const name of colourNames) {
    const key = colourKey(name);
    if (!key) continue;
    const two = twoTone(name);
    const base = (k: string) => k.replace(/with.*$/, "");
    const related = (s: (typeof swatches)[number]) => s.key.startsWith(key) || key.startsWith(s.key) || base(s.key) === base(key);
    const hit =
      swatches.find((s) => s.key === key) ??
      swatches.find((s) => related(s) && s.two === two) ??
      swatches.find((s) => related(s));
    if (hit) out[name] = `/api/photos/${encodeURIComponent(slug)}/${hit.i}`;
  }
  return out;
}

/** Apply photos in place to anything shaped like a vehicle with images. */
export function applyPhotos<T extends { slug: string; images?: VehicleImage[] | null }>(vehicle: T | null | undefined): T | null | undefined {
  if (vehicle) vehicle.images = withPhotos(vehicle.slug, vehicle.images ?? []);
  return vehicle;
}
