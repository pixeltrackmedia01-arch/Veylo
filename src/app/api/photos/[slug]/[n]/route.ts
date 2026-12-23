import { PHOTO_BUCKET, getPhotoManifest, photoStorageKey } from "@/lib/photo-library";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const SIGNED_URL_SECONDS = 60 * 60;

/**
 * Serves vehicle photos by slug and index in the manifest (never by a path from
 * the request), as a redirect to a short-lived signed Storage URL.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; n: string }> }) {
  const { slug, n } = await params;
  const manifest = getPhotoManifest();
  if (!manifest) return new Response("Not found (photo list .photo-library.json is missing on the server)", { status: 404 });
  const photo = manifest[slug]?.photos[Number(n)];
  if (!photo) return new Response("Not found (no such photo in the list)", { status: 404 });

  const admin = createAdminClient();
  if (!admin) return new Response("Photo storage is not configured (SUPABASE_SERVICE_ROLE_KEY missing)", { status: 503 });
  const key = photoStorageKey(photo.path);
  const { data, error } = await admin.storage.from(PHOTO_BUCKET).createSignedUrl(key, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) {
    return new Response(`Not found (Supabase could not sign "${key}": ${error?.message ?? "no URL returned"})`, { status: 404 });
  }
  return new Response(null, {
    status: 302,
    headers: { Location: data.signedUrl, "Cache-Control": "private, max-age=3000" },
  });
}
