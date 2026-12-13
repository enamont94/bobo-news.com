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

const FEED_REVALIDATE_SECONDS = 3600;

/**
 * Catalogue des podcasts : l'archive complète des vidéos de chaque chaîne
 * (générée par le workflow GitHub « Découverte contenus externes ») est
 * complétée à l'exécution par le flux RSS YouTube, pour que les nouvelles
 * vidéos apparaissent sans redéploiement.
 */
export async function getPodcastShows(): Promise<PodcastShow[]> {
  const feeds = new Map<string, FeedEntry[]>();
  await Promise.all(
    [...new Set(podcastShows.map((show) => show.channelId))].map(async (channelId) => {
      feeds.set(channelId, await fetchChannelFeed(channelId));
    }),
  );

  return podcastShows.map((show) => {
    const stored = ((archive as Record<string, ArchiveChannel>)[show.channelId]?.[show.kind] ?? []).map(
      (entry): PodcastVideo => ({ id: entry.id, title: entry.t?.trim() || "Vidéo", duration: entry.d ?? null }),
    );
    const feed = (feeds.get(show.channelId) ?? []).filter((entry) => (show.kind === "shorts" ? entry.isShort : !entry.isShort));
    const feedById = new Map(feed.map((entry) => [entry.id, entry]));

    const fresh = feed.filter((entry) => !stored.some((video) => video.id === entry.id)).map((entry): PodcastVideo => ({ id: entry.id, title: entry.title, publishedAt: entry.publishedAt }));
    const merged: PodcastVideo[] = [...fresh, ...stored.map((video) => ({ ...video, publishedAt: feedById.get(video.id)?.publishedAt }))];
    const { matchesTitle } = show;
    const byTitle = matchesTitle ? merged.filter((video) => matchesTitle(video.title)) : merged;
    const filtered = show.minDurationSeconds ? byTitle.filter((video) => !video.duration || video.duration >= show.minDurationSeconds!) : byTitle;

    return {
      ...show,
      videos: show.limit ? filtered.slice(0, show.limit) : filtered,
      channelUrl: show.handle ? `https://www.youtube.com/${show.handle}` : `https://www.youtube.com/channel/${show.channelId}`,
    };
  });
}

type FeedEntry = { id: string; title: string; publishedAt?: string; isShort: boolean };

async function fetchChannelFeed(channelId: string): Promise<FeedEntry[]> {
  try {
    const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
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
