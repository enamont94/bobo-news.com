import "server-only";

import { podcastShows, type PodcastShowConfig } from "@/data/podcast-shows";
import archive from "@/data/podcasts.generated.json";

export type PodcastVideo = {
  id: string;
  title: string;
  duration?: number | null;
  publishedAt?: string;
};

export type PodcastShow = PodcastShowConfig & {
  videos: PodcastVideo[];
  channelUrl: string;
};

type ArchiveEntry = { id: string; t?: string | null; d?: number | null };
type ArchiveChannel = { videos?: ArchiveEntry[]; shorts?: ArchiveEntry[] };

const FEED_REVALIDATE_SECONDS = 600;

/**
 * Catalogue des podcasts : l'archive complète des vidéos de chaque chaîne
 * (générée par le workflow GitHub « Découverte contenus externes ») est
 * complétée à l'exécution par le flux RSS YouTube, pour que les nouvelles
 * vidéos apparaissent sans redéploiement.
 */
export async function getPodcastShows(): Promise<PodcastShow[]> {
  const feeds = new Map<string, FeedEntry[]>();
  const sources = new Set(podcastShows.map(sourceKey));
  await Promise.all([...sources].map(async (key) => feeds.set(key, await fetchFeed(key))));
  const store = archive as Record<string, ArchiveChannel>;

  // Vidéos appartenant à chaque playlist (archive + flux récent), pour les retirer du carrousel de la chaîne.
  const playlistIds = new Map<string, Set<string>>();
  for (const show of podcastShows) {
    if (!show.playlistId) continue;
    const key = sourceKey(show);
    playlistIds.set(show.playlistId, new Set([...(store[key]?.videos ?? []).map((v) => v.id), ...(feeds.get(key) ?? []).map((v) => v.id)]));
  }

  return podcastShows.map((show) => {
    const key = sourceKey(show);
    const stored = (store[key]?.[show.playlistId ? "videos" : show.kind] ?? []).map(
      (entry): PodcastVideo => ({ id: entry.id, title: entry.t?.trim() || "Vidéo", duration: entry.d ?? null }),
    );
    const feed = (feeds.get(key) ?? []).filter((entry) => (show.kind === "shorts" ? entry.isShort : !entry.isShort));
    const feedById = new Map(feed.map((entry) => [entry.id, entry]));

    const fresh = feed
      .filter((entry) => !stored.some((video) => video.id === entry.id))
      .sort((a, b) => (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0))
      .map((entry): PodcastVideo => ({ id: entry.id, title: entry.title, publishedAt: entry.publishedAt }));
    const merged: PodcastVideo[] = [...fresh, ...stored.map((video) => ({ ...video, publishedAt: feedById.get(video.id)?.publishedAt }))];
    const excluded = (show.excludePlaylists ?? []).flatMap((id) => [...(playlistIds.get(id) ?? [])]);
    const outsidePlaylists = excluded.length ? merged.filter((video) => !excluded.includes(video.id)) : merged;
    const { matchesTitle } = show;
    const byTitle = matchesTitle ? outsidePlaylists.filter((video) => matchesTitle(video.title)) : outsidePlaylists;
    const filtered = show.minDurationSeconds ? byTitle.filter((video) => !video.duration || video.duration >= show.minDurationSeconds!) : byTitle;

    return {
      ...show,
      videos: show.limit ? filtered.slice(0, show.limit) : filtered,
      channelUrl: show.playlistId
        ? `https://www.youtube.com/playlist?list=${show.playlistId}`
        : show.handle ? `https://www.youtube.com/${show.handle}` : `https://www.youtube.com/channel/${show.channelId}`,
    };
  });
}

/** Clé de l'archive et du flux : « playlist:<id> » pour une playlist, sinon l'identifiant de chaîne. */
function sourceKey(show: PodcastShowConfig) {
  return show.playlistId ? `playlist:${show.playlistId}` : show.channelId;
}

type FeedEntry = { id: string; title: string; publishedAt?: string; isShort: boolean };

async function fetchFeed(key: string): Promise<FeedEntry[]> {
  const query = key.startsWith("playlist:") ? `playlist_id=${encodeURIComponent(key.slice(9))}` : `channel_id=${encodeURIComponent(key)}`;
  try {
    const response = await fetch(`https://www.youtube.com/feeds/videos.xml?${query}`, {
      next: { revalidate: FEED_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return [];
    return parseYoutubeFeed(await response.text());
  } catch {
    return [];
  }
}

export function parseYoutubeFeed(xml: string): FeedEntry[] {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].flatMap(([, entry]) => {
    const id = entry.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1];
    if (!id) return [];
    const title = decodeXml(entry.match(/<title>([^<]*)<\/title>/)?.[1] ?? "Vidéo");
    const publishedAt = entry.match(/<published>([^<]+)<\/published>/)?.[1];
    const link = entry.match(/<link[^>]+href="([^"]+)"/)?.[1] ?? "";
    return [{ id, title, publishedAt, isShort: link.includes("/shorts/") }];
  });
}

function decodeXml(value: string) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
