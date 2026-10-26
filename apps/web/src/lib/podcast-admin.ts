import "server-only";

import { revalidatePath, revalidateTag } from "next/cache";
import { PODCAST_EPISODES_TAG } from "@/services/podcast-episodes.service";

const UPLOAD_TOKEN_TTL_MS = 15 * 60 * 1000;

/** Vide le cache des pages publiques des podcasts : la modification est en ligne immédiatement. */
export function refreshPodcastPages(...slugs: Array<string | null | undefined>) {
  revalidateTag(PODCAST_EPISODES_TAG, { expire: 0 });
  revalidatePath("/podcasts");
  revalidatePath("/sitemap.xml");
  for (const slug of new Set(slugs.filter(Boolean))) revalidatePath(`/podcasts/${slug}`);
}

function base64Url(bytes: ArrayBuffer) {
  return Buffer.from(bytes).toString("base64url");
}

/** Jeton d'envoi direct au Worker (même format que apps/worker/src/podcasts.ts). */
export async function createPodcastUploadToken(secret: string, kind: "audio" | "image", now = Date.now()) {
  const payload = `podcast.${kind}.${now + UPLOAD_TOKEN_TTL_MS}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return `${payload}~${base64Url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)))}`;
}
