import "server-only";

import { cache } from "react";

/**
 * Épisodes de podcast gérés dans l'administration (/admin/podcasts) et
 * stockés par le Worker (D1 + R2). Les pages publiques les relisent avec le
 * cache « podcast-episodes », vidé à chaque modification dans l'administration.
 */
export const PODCAST_EPISODES_TAG = "podcast-episodes";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

export type PodcastMediaKind = "audio" | "video" | "youtube" | "spotify" | "soundcloud" | "apple" | "deezer" | "link";

export type PodcastEpisode = {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverUrl: string | null;
  category: string | null;
  mediaKind: PodcastMediaKind;
  mediaUrl: string | null;
  embedUrl: string | null;
  publishedAt: string | null;
  durationSeconds: number | null;
  seoTitle: string | null;
  seoDescription: string | null;
  seoImageUrl: string | null;
  updatedAt: string;
};

export type AdminPodcastEpisode = PodcastEpisode & {
  status: "draft" | "published";
  sortOrder: number;
  playCount: number;
  createdAt: string;
};

export function getApiBaseUrl() {
  return (process.env.BOBONEWS_API_URL ?? process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? process.env.VITE_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

async function publicFetch<T>(path: string): Promise<T | undefined> {
  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      next: { revalidate: 300, tags: [PODCAST_EPISODES_TAG] },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return undefined;
    return (await response.json()) as T;
  } catch {
    return undefined;
  }
}

export const getPublishedPodcastEpisodes = cache(async (): Promise<PodcastEpisode[]> => {
  const payload = await publicFetch<{ episodes?: PodcastEpisode[] }>("/podcast-episodes?limit=100");
  return payload?.episodes ?? [];
});

export const getPublishedPodcastEpisode = cache(async (slug: string): Promise<PodcastEpisode | undefined> => {
  const payload = await publicFetch<{ episode?: PodcastEpisode }>(`/podcast-episodes/${encodeURIComponent(slug)}`);
  return payload?.episode;
});

/** Appel administrateur au Worker (jeton ADMIN_SECRET, jamais exposé au navigateur). */
export async function callPodcastAdmin<T>(path: string, init: RequestInit = {}): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return { ok: false, status: 503, data: { error: "ADMIN_SECRET absent sur le serveur." } as T & { error?: string } };
  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...init,
      headers: { accept: "application/json", "content-type": "application/json", Authorization: `Bearer ${secret}`, ...(init.headers ?? {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string };
    return { ok: response.ok, status: response.status, data };
  } catch (error) {
    return { ok: false, status: 502, data: { error: error instanceof Error ? error.message : "Worker injoignable." } as T & { error?: string } };
  }
}

export async function getAdminPodcastEpisodes() {
  const result = await callPodcastAdmin<{ episodes?: AdminPodcastEpisode[] }>("/admin/podcast-episodes");
  return { episodes: result.data.episodes ?? [], error: result.ok ? undefined : result.data.error ?? "Chargement impossible." };
}

export function formatPodcastDuration(seconds: number | null | undefined) {
  if (!seconds || seconds <= 0) return undefined;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours ? `${hours} h ${String(minutes).padStart(2, "0")}` : `${minutes} min`;
}

/** Description courte (aperçu de partage, cartes) à partir du texte saisi. */
export function podcastSummary(episode: Pick<PodcastEpisode, "seoDescription" | "description" | "title">, max = 160) {
  const value = (episode.seoDescription || episode.description || `Écoutez « ${episode.title} », un podcast Bobo News.`).replace(/\s+/g, " ").trim();
  return value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
}
