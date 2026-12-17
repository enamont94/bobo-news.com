import "server-only";

import archive from "@/data/instagram-posts.generated.json";

export type InstagramPostKind = "video";

export type InstagramPost = {
  id: string;
  shortcode: string;
  permalink: string;
  image: string;
  title: string;
  caption: string;
  kind: InstagramPostKind;
  slideCount: number;
};

export type InstagramFeed = {
  username: string;
  profileUrl: string;
  avatar: string;
  totalPosts: number;
  posts: InstagramPost[];
  source: "worker" | "live" | "archive";
  fetchedAt: string;
};

const USERNAME = "bobonewscom";
const REELS_URL = `https://www.instagram.com/${USERNAME}/reels/`;
const PROFILE_URL = `https://www.instagram.com/${USERNAME}/`;
const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";
const LIVE_CACHE_TTL_MS = 5 * 60 * 1000;
const SHORTCODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const BOT_USER_AGENTS = [
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
];

type RawImageCandidate = { width?: number; height?: number; url?: string };
type RawInstagramNode = {
  pk?: string | number;
  image_versions2?: { candidates?: RawImageCandidate[] };
  caption?: { text?: string } | null;
  media_type?: number;
  product_type?: string;
};

type LiveCacheEntry = {
  posts: InstagramPost[];
  source: "worker" | "live";
  expiresAt: number;
  fetchedAt: string;
};

let liveCache: LiveCacheEntry | null = null;
let inFlightFetch: Promise<{ posts: InstagramPost[]; source: "worker" | "live" | "archive" }> | null = null;

function workerApiBase(): string {
  return (
    process.env.BOBONEWS_API_URL ??
    process.env.NEXT_PUBLIC_BOBONEWS_API_URL ??
    process.env.VITE_BOBONEWS_API_URL ??
    DEFAULT_API_URL
  ).replace(/\/$/, "");
}

/**
 * Vidéos (Reels) Instagram de @bobonewscom :
 * 1. Lit la liste synchronisée toutes les 15 min par le Worker Cloudflare (R2, miniatures durables)
 * 2. Complète par une lecture directe d'Instagram si besoin (cache mémoire 5 min)
 * 3. Fusionne avec l'archive locale (public/instagram/) et trie strictement du plus récent au plus ancien.
 */
export async function getInstagramFeed(options?: { bypassCache?: boolean }): Promise<InstagramFeed> {
  const storedVideos: InstagramPost[] = (archive.posts ?? [])
    .filter((post) => post.kind === "video")
    .map((post) => ({
      id: post.id,
      shortcode: post.shortcode,
      permalink: post.permalink,
      image: post.image,
      title: post.title,
      caption: post.caption,
      kind: "video",
      slideCount: 1,
    }));

  const storedByShortcode = new Map(storedVideos.map((video) => [video.shortcode, video]));
  const { posts: remote, source, fetchedAt } = await getRemoteReelsCached(options?.bypassCache === true);

  if (!remote.length) {
    const sortedStored = sortNewestFirst(storedVideos);
    return {
      username: archive.username || USERNAME,
      profileUrl: archive.profileUrl || REELS_URL,
      avatar: archive.avatar || "/logo-mark.png",
      totalPosts: sortedStored.length,
      posts: sortedStored,
      source: "archive",
      fetchedAt,
    };
  }

  const seen = new Set<string>();
  const merged: InstagramPost[] = [];

  for (const remoteVideo of remote) {
    if (seen.has(remoteVideo.shortcode)) continue;
    seen.add(remoteVideo.shortcode);
    const archived = storedByShortcode.get(remoteVideo.shortcode);
    // Préfère une image locale (public/instagram/) si présente, sinon l'image durable R2 du Worker ou CDN frais.
    merged.push(archived ? { ...remoteVideo, image: archived.image } : remoteVideo);
  }

  for (const storedVideo of storedVideos) {
    if (seen.has(storedVideo.shortcode)) continue;
    seen.add(storedVideo.shortcode);
    merged.push(storedVideo);
  }

  const limited = sortNewestFirst(merged).slice(0, 24);
  return {
    username: archive.username || USERNAME,
    profileUrl: archive.profileUrl || REELS_URL,
    avatar: archive.avatar || "/logo-mark.png",
    totalPosts: limited.length,
    posts: limited,
    source,
    fetchedAt,
  };
}

async function getRemoteReelsCached(
  bypassCache: boolean,
): Promise<{ posts: InstagramPost[]; source: "worker" | "live" | "archive"; fetchedAt: string }> {
  const now = Date.now();
  if (!bypassCache && liveCache && liveCache.expiresAt > now) {
    return { posts: liveCache.posts, source: liveCache.source, fetchedAt: liveCache.fetchedAt };
  }

  if (!inFlightFetch) {
    inFlightFetch = fetchRemoteReels(bypassCache).finally(() => {
      inFlightFetch = null;
    });
  }

  const result = await inFlightFetch;
  const fetchedAt = new Date().toISOString();
  if (result.posts.length > 0 && result.source !== "archive") {
    liveCache = { posts: result.posts, source: result.source, expiresAt: Date.now() + LIVE_CACHE_TTL_MS, fetchedAt };
    return { posts: result.posts, source: result.source, fetchedAt };
  }

  if (liveCache?.posts.length) {
    return { posts: liveCache.posts, source: liveCache.source, fetchedAt: liveCache.fetchedAt };
  }

  return { posts: [], source: "archive", fetchedAt };
}

async function fetchRemoteReels(
  bypassCache: boolean,
): Promise<{ posts: InstagramPost[]; source: "worker" | "live" | "archive" }> {
  const workerVideos = await fetchWorkerInstagramReels(bypassCache);
  if (workerVideos.length > 0) {
    return { posts: workerVideos, source: "worker" };
  }

  const directVideos = await fetchLiveInstagramReels();
  if (directVideos.length > 0) {
    return { posts: directVideos, source: "live" };
  }

  return { posts: [], source: "archive" };
}

async function fetchWorkerInstagramReels(refresh: boolean): Promise<InstagramPost[]> {
  try {
    const query = refresh ? "?refresh=1" : "";
    const response = await fetch(`${workerApiBase()}/social/instagram-reels${query}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(refresh ? 12_000 : 4500),
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { videos?: unknown[] };
    if (!Array.isArray(payload.videos)) return [];
    const valid: InstagramPost[] = [];
    for (const raw of payload.videos) {
      const item = raw as Partial<InstagramPost>;
      if (
        typeof item.id === "string" &&
        typeof item.shortcode === "string" &&
        typeof item.permalink === "string" &&
        typeof item.image === "string" &&
        typeof item.title === "string"
      ) {
        valid.push({
          id: item.id,
          shortcode: item.shortcode,
          permalink: item.permalink,
          image: item.image,
          title: item.title,
          caption: typeof item.caption === "string" ? item.caption : item.title,
          kind: "video",
          slideCount: 1,
        });
      }
    }
    return sortNewestFirst(valid);
  } catch {
    return [];
  }
}

export async function fetchLiveInstagramReels(): Promise<InstagramPost[]> {
  const collected: InstagramPost[] = [];
  const seen = new Set<string>();

  for (const url of [REELS_URL, PROFILE_URL]) {
    for (const ua of BOT_USER_AGENTS) {
      try {
        const response = await fetch(url, {
          headers: {
            "User-Agent": ua,
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "fr-FR,fr;q=0.9",
          },
          cache: "no-store",
          signal: AbortSignal.timeout(6500),
        });
        if (!response.ok) continue;
        const html = await response.text();
        for (const video of parseInstagramReelsHtml(html)) {
          if (seen.has(video.shortcode)) continue;
          seen.add(video.shortcode);
          collected.push(video);
        }
        if (collected.length >= 6) return sortNewestFirst(collected);
      } catch {
        // Tente l'agent ou l'URL suivante.
      }
    }
  }

  return sortNewestFirst(collected);
}

/** Trie par identifiant numérique Instagram (pk) décroissant : les vidéos les plus récentes toujours en tête. */
function sortNewestFirst(posts: InstagramPost[]): InstagramPost[] {
  return [...posts].sort((a, b) => compareNumericDesc(a.id, b.id));
}

function compareNumericDesc(a: string, b: string): number {
  const da = a.replace(/^0+/, "");
  const db = b.replace(/^0+/, "");
  if (da.length !== db.length) return db.length - da.length;
  if (da === db) return 0;
  return db > da ? 1 : -1;
}

export function parseInstagramReelsHtml(html: string): InstagramPost[] {
  const rawNodes: RawInstagramNode[] = [];
  const seenPks = new Set<string>();

  const walk = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    const record = value as Record<string, unknown>;
    const isVideo = record.media_type === 2 || record.product_type === "clips";
    if (isVideo && "image_versions2" in record && "pk" in record) {
      const pk = String(record.pk ?? "").split("_")[0];
      if (/^\d+$/.test(pk) && !seenPks.has(pk)) {
        seenPks.add(pk);
        rawNodes.push(record as RawInstagramNode);
      }
      return;
    }
    for (const child of Object.values(record)) walk(child);
  };

  for (const match of html.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const payload = match[1];
    if (!payload || !payload.includes("image_versions2")) continue;
    try {
      walk(JSON.parse(payload));
    } catch {
      // Ignore les blocs JSON non valides.
    }
  }

  const videos: InstagramPost[] = [];
  for (const node of rawNodes) {
    const pk = String(node.pk ?? "").split("_")[0];
    const image = pickVerticalCandidateUrl(node.image_versions2?.candidates);
    if (!pk || !image) continue;
    const shortcode = pkToShortcode(pk);
    if (!shortcode) continue;
    const caption = (node.caption?.text ?? "").trim();
    videos.push({
      id: pk,
      shortcode,
      permalink: `https://www.instagram.com/reel/${shortcode}/`,
      image,
      title: extractCaptionTitle(caption),
      caption: caption.slice(0, 600),
      kind: "video",
      slideCount: 1,
    });
  }

  return sortNewestFirst(videos);
}

/** Récupère l'URL directe du flux MP4 d'un Reel Instagram. */
export async function fetchInstagramReelVideoUrl(shortcode: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{6,24}$/.test(shortcode)) return null;
  try {
    const response = await fetch(`https://www.instagram.com/reel/${encodeURIComponent(shortcode)}/`, {
      headers: {
        "User-Agent": BOT_USER_AGENTS[0],
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "fr-FR,fr;q=0.9",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return null;
    const html = await response.text();
    return extractReelMp4Url(html);
  } catch {
    return null;
  }
}

function extractReelMp4Url(html: string): string | null {
  let found: string | null = null;

  const walk = (value: unknown): void => {
    if (found || !value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.video_versions) && record.video_versions.length > 0) {
      for (const candidate of record.video_versions) {
        const url = typeof (candidate as { url?: unknown })?.url === "string" ? (candidate as { url: string }).url : null;
        if (url && /^https:\/\/[^/]+\.(cdninstagram\.com|fbcdn\.net)\//.test(url)) {
          found = url;
          return;
        }
      }
    }
    for (const child of Object.values(record)) walk(child);
  };

  for (const match of html.matchAll(/<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const payload = match[1];
    if (!payload || !payload.includes("video_versions")) continue;
    try {
      walk(JSON.parse(payload));
      if (found) return found;
    } catch {
      // Ignore les blocs JSON non valides.
    }
  }

  return null;
}

function pickVerticalCandidateUrl(candidates: RawImageCandidate[] | undefined): string | null {
  if (!candidates?.length) return null;
  const vertical = candidates.filter((c) => (c.height ?? 0) > (c.width ?? 0) && Boolean(c.url));
  const pool = vertical.length ? vertical : candidates.filter((c) => Boolean(c.url));
  for (const width of [640, 720, 480, 1080]) {
    const match = pool.find((candidate) => candidate.width === width && candidate.url);
    if (match?.url) return match.url;
  }
  return pool[0]?.url ?? null;
}

function extractCaptionTitle(caption: string): string {
  for (const rawLine of caption.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+/g, " ").trim();
    if (line && !line.startsWith("#")) return line.slice(0, 160);
  }
  return "Vidéo Bobo News";
}

/** Convertit un identifiant numérique Instagram (pk) en shortcode d'URL (/reel/<code>/). */
export function pkToShortcode(pk: string): string {
  let digits = pk.replace(/^0+/, "");
  if (!digits || !/^\d+$/.test(digits)) return "";
  let result = "";
  while (digits.length > 0) {
    let remainder = 0;
    let quotient = "";
    for (let i = 0; i < digits.length; i += 1) {
      const current = remainder * 10 + (digits.charCodeAt(i) - 48);
      const q = Math.floor(current / 64);
      remainder = current % 64;
      if (quotient.length > 0 || q > 0) quotient += String(q);
    }
    result = SHORTCODE_ALPHABET[remainder] + result;
    digits = quotient;
  }
  return result;
}
