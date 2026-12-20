import "server-only";

import { podcastShows, type PodcastShowConfig } from "@/data/podcast-shows";
import archive from "@/data/podcasts.generated.json";

export type PodcastVideo = {
  id: string;
  title: string;
  duration?: number | null;
  publishedAt?: string;
  /** Vues YouTube (archive quotidienne, ou flux RSS pour les vidéos les plus récentes). */
  views?: number | null;
};

export type PodcastShow = PodcastShowConfig & {
  videos: PodcastVideo[];
  channelUrl: string;
  /** Vues cumulées des vidéos de l'émission. */
  views: number;
};

export type PodcastStats = {
  totalViews: number;
  shows: number;
  videos: number;
  hours: number;
};

type ArchiveEntry = { id: string; t?: string | null; d?: number | null; v?: number | null };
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
      (entry): PodcastVideo => ({ id: entry.id, title: entry.t?.trim() || "Vidéo", duration: entry.d ?? null, views: entry.v ?? null }),
    );
    const feed = (feeds.get(key) ?? []).filter((entry) => (show.kind === "shorts" ? entry.isShort : !entry.isShort));
    const feedById = new Map(feed.map((entry) => [entry.id, entry]));

    const fresh = feed
      .filter((entry) => !stored.some((video) => video.id === entry.id))
      .sort((a, b) => (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0))
      .map((entry): PodcastVideo => ({ id: entry.id, title: entry.title, publishedAt: entry.publishedAt, views: entry.views ?? null }));
    // Le flux RSS donne des vues plus fraîches que l'archive quotidienne pour les vidéos récentes.
    const merged: PodcastVideo[] = [
      ...fresh,
      ...stored.map((video) => {
        const recent = feedById.get(video.id);
        return { ...video, publishedAt: recent?.publishedAt, views: recent?.views ?? video.views ?? null };
      }),
    ];
    const excluded = (show.excludePlaylists ?? []).flatMap((id) => [...(playlistIds.get(id) ?? [])]);
    const outsidePlaylists = excluded.length ? merged.filter((video) => !excluded.includes(video.id)) : merged;
    const { matchesTitle } = show;
    const byTitle = matchesTitle ? outsidePlaylists.filter((video) => matchesTitle(video.title)) : outsidePlaylists;
    const filtered = show.minDurationSeconds ? byTitle.filter((video) => !video.duration || video.duration >= show.minDurationSeconds!) : byTitle;

    const videos = show.limit ? filtered.slice(0, show.limit) : filtered;
    return {
      ...show,
      videos,
      views: videos.reduce((sum, video) => sum + (video.views ?? 0), 0),
      channelUrl: show.playlistId
        ? `https://www.youtube.com/playlist?list=${show.playlistId}`
        : show.handle ? `https://www.youtube.com/${show.handle}` : `https://www.youtube.com/channel/${show.channelId}`,
    };
  });
}

/** Chiffres clés de la page podcasts : vues cumulées, émissions, vidéos, heures de programmes. */
export function getPodcastStats(shows: PodcastShow[]): PodcastStats {
  const seen = new Map<string, PodcastVideo>();
  for (const show of shows) for (const video of show.videos) if (!seen.has(video.id)) seen.set(video.id, video);
  const videos = [...seen.values()];
  return {
    totalViews: videos.reduce((sum, video) => sum + (video.views ?? 0), 0),
    shows: shows.filter((show) => show.videos.length).length,
    videos: videos.length,
    hours: Math.round(videos.reduce((sum, video) => sum + (video.duration ?? 0), 0) / 3600),
  };
}

/** Clé de l'archive et du flux : « playlist:<id> » pour une playlist, sinon l'identifiant de chaîne. */
function sourceKey(show: PodcastShowConfig) {
  return show.playlistId ? `playlist:${show.playlistId}` : show.channelId;
}

type FeedEntry = { id: string; title: string; publishedAt?: string; isShort: boolean; views?: number };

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
    const views = Number(entry.match(/<media:statistics views="(\d+)"/)?.[1]);
    return [{ id, title, publishedAt, isShort: link.includes("/shorts/"), views: Number.isFinite(views) ? views : undefined }];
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
