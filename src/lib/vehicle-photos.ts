import { vehicleImageUrl } from "@/components/shared/vehicle-image";
import type { VehicleImage } from "@/lib/types";

/** Sort a vehicle's images in place by their admin-set order (main photo first). */
export function sortImages<T extends { images?: VehicleImage[] | null }>(vehicle: T | null | undefined): T | null | undefined {
  if (vehicle?.images) vehicle.images.sort((a, b) => a.sort_order - b.sort_order);
  return vehicle;
}

function colourKey(name: string) {
  return name
    .toLowerCase()
    .replace(/balck/g, "black")
    .replace(/\(.*?\)/g, "")
    .replace(/(with|and)?[\s-]*(dual|single)[\s-]*ton(e)?.*$/, "")
    .replace(/[^a-z]/g, "");
}

/** The colour named by a colour photo: its caption after " — ", else its file name. */
function colourLabel(image: VehicleImage, file: string) {
  const caption = image.alt_text.split(" — ")[1];
  return caption ?? file.replace(/^colour-/, "").replace(/\.[^.]+$/, "").replace(/-/g, " ");
}

/**
 * Colour photos (files named `colour-*`) matched to the vehicle's paint
 * names, as { colourName: url }.
 */
export function colourPhotos(images: VehicleImage[], colourNames: string[]): Record<string, string> {
  // Two-tone paints ("with black roof", "dual tone", "+ black") should match two-tone photos.
  const twoTone = (s: string) => /\bwith\b|roof|dual|\+/i.test(s);
  const swatches = images
    .map((image) => {
      const file = (image.storage_path ?? "").split("/").pop()?.toLowerCase() ?? "";
      const label = file.startsWith("colour-") ? colourLabel(image, file) : "";
      return { key: colourKey(label), two: twoTone(label), url: vehicleImageUrl(image) };
    })
    .filter((s) => s.key && s.url);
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
    if (hit?.url) out[name] = hit.url;
  }
  return out;
}
