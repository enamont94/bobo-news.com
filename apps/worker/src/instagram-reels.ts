/**
 * Synchronisation automatique des vidéos (Reels) Instagram de @bobonewscom.
 *
 * Stocke le manifeste (`instagram/reels.json`) et les miniatures 9:16 durables
 * (`instagram/<shortcode>.jpg`) dans R2 (MEDIA_BUCKET) — zéro lecture D1.
 *
 * Stratégie (par ordre de priorité) :
 * 1. API officielle Meta / Instagram Graph (`INSTAGRAM_ACCESS_TOKEN` [+ `INSTAGRAM_USER_ID`])
 *    ou flux JSON du Studio (`STUDIO_INSTAGRAM_REELS_URL`) — 0 €, sans blocage 429.
 * 2. Lecture directe de instagram.com/bobonewscom/reels/ (0 €).
 * 3. Relais Apify (`apify~instagram-reel-scraper`, via APIFY_API / APIFY_API_2).
 *
 * Rafraîchi automatiquement par le cron toutes les 60 min (ou 15 min si API officielle)
 * et servi en < 20 ms depuis R2 sur GET /social/instagram-reels.
 */

export type InstagramReelItem = {
  id: string;
  shortcode: string;
  permalink: string;
  image: string;
  title: string;
  caption: string;
  publishedAt?: string;
  kind: "video";
  slideCount: 1;
};

export type InstagramReelsManifest = {
  username: string;
  profileUrl: string;
  syncedAt: string;
  source: "graph" | "studio" | "live" | "apify" | "cache";
  videos: InstagramReelItem[];
};

export type InstagramReelsEnv = {
  MEDIA_BUCKET?: R2Bucket;
  MEDIA_PUBLIC_URL?: string;
  INSTAGRAM_ACCESS_TOKEN?: string;
  INSTAGRAM_USER_ID?: string;
  STUDIO_INSTAGRAM_REELS_URL?: string;
  APIFY_API?: string;
  APIFY_API_2?: string;
  BRIGHT_DATA_API_KEY?: string;
  BRIGHT_DATA_ZONE?: string;
  BRIGHT_DATA_ENDPOINT?: string;
};

type Context = { request: Request; env: InstagramReelsEnv; url: URL; params: Record<string, string> };

const USERNAME = "bobonewscom";
const REELS_URL = `https://www.instagram.com/${USERNAME}/reels/`;
const MANIFEST_KEY = "instagram/reels.json";
const OFFICIAL_STALE_MS = 15 * 60 * 1000;
const SCRAPER_STALE_MS = 60 * 60 * 1000;
const MAX_VIDEOS = 24;
const SHORTCODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const GOOGLEBOT_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

type RawImageCandidate = { width?: number; height?: number; url?: string };
type RawInstagramNode = {
  pk?: string | number;
  image_versions2?: { candidates?: RawImageCandidate[] };
  caption?: { text?: string } | null;
  media_type?: number;
  product_type?: string;
};

type GraphMediaItem = {
  id?: string;
  caption?: string;
  media_type?: string;
  media_product_type?: string;
  permalink?: string;
  thumbnail_url?: string;
  media_url?: string;
  timestamp?: string;
};

type ApifyReelItem = {
  id?: string | number;
  shortCode?: string;
  shortcode?: string;
  url?: string;
  displayUrl?: string;
  thumbnailUrl?: string;
  caption?: string;
  timestamp?: string;
  type?: string;
};

type FetchAttempt = {
  via: string;
  status: number | null;
  bytes: number;
  found: number;
  error?: string;
};

function mediaPublicBase(env: InstagramReelsEnv): string {
  return (env.MEDIA_PUBLIC_URL ?? "https://bobonews-automation.nessimrami123.workers.dev/media").replace(/\/$/, "");
}

function compareNumericDesc(a: string, b: string): number {
  const da = a.replace(/^0+/, "");
  const db = b.replace(/^0+/, "");
  if (da.length !== db.length) return db.length - da.length;
  if (da === db) return 0;
  return db > da ? 1 : -1;
}

function sortNewestFirst(videos: InstagramReelItem[]): InstagramReelItem[] {
  return [...videos].sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : NaN;
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : NaN;
    if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return tb - ta;
    return compareNumericDesc(a.id, b.id);
  });
}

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

function shortcodeFromPermalink(permalink: string | undefined): string {
  if (!permalink) return "";
  const match = permalink.match(/\/(?:reel|p)\/([A-Za-z0-9_-]+)/);
  return match?.[1] ?? "";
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

export function parseInstagramReelsHtml(html: string): InstagramReelItem[] {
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
      // Ignore les blocs JSON invalides.
    }
  }

  const videos: InstagramReelItem[] = [];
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

async function fetchReelsViaMetaGraph(env: InstagramReelsEnv, attempts: FetchAttempt[]): Promise<InstagramReelItem[]> {
  const token = env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (!token) return [];
  const fields = "id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp";
  const endpoint = env.INSTAGRAM_USER_ID?.trim()
    ? `https://graph.facebook.com/v22.0/${encodeURIComponent(env.INSTAGRAM_USER_ID.trim())}/media?fields=${fields}&limit=25&access_token=${encodeURIComponent(token)}`
    : `https://graph.instagram.com/me/media?fields=${fields}&limit=25&access_token=${encodeURIComponent(token)}`;

  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(10_000) });
    const rawText = await response.text().catch(() => "");
    if (!response.ok) {
      attempts.push({ via: "meta:graph", status: response.status, bytes: rawText.length, found: 0, error: rawText.slice(0, 140) });
      return [];
    }
    const payload = JSON.parse(rawText) as { data?: GraphMediaItem[] };
    const videos: InstagramReelItem[] = [];
    const seen = new Set<string>();
    for (const item of payload.data ?? []) {
      const isVideo = item.media_type === "VIDEO" || item.media_product_type === "REELS";
      if (!isVideo) continue;
      const shortcode = shortcodeFromPermalink(item.permalink) || (item.id ? pkToShortcode(item.id) : "");
      const image = (item.thumbnail_url ?? "").trim();
      if (!shortcode || !image || seen.has(shortcode)) continue;
      seen.add(shortcode);
      const caption = (item.caption ?? "").trim();
      videos.push({
        id: item.id && /^\d+$/.test(item.id) ? item.id : shortcode,
        shortcode,
        permalink: item.permalink || `https://www.instagram.com/reel/${shortcode}/`,
        image,
        title: extractCaptionTitle(caption),
        caption: caption.slice(0, 600),
        publishedAt: item.timestamp,
        kind: "video",
        slideCount: 1,
      });
    }
    const sorted = sortNewestFirst(videos);
    attempts.push({ via: "meta:graph", status: response.status, bytes: rawText.length, found: sorted.length });
    return sorted;
  } catch (error) {
    attempts.push({ via: "meta:graph", status: null, bytes: 0, found: 0, error: String(error).slice(0, 140) });
    return [];
  }
}

async function fetchReelsViaStudio(env: InstagramReelsEnv, attempts: FetchAttempt[]): Promise<InstagramReelItem[]> {
  const url = env.STUDIO_INSTAGRAM_REELS_URL?.trim();
  if (!url || !/^https:\/\//.test(url)) return [];
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const rawText = await response.text().catch(() => "");
    if (!response.ok) {
      attempts.push({ via: "studio:reels", status: response.status, bytes: rawText.length, found: 0 });
      return [];
    }
    const payload = JSON.parse(rawText) as { videos?: Partial<InstagramReelItem>[] };
    const videos = (payload.videos ?? [])
      .filter((v): v is InstagramReelItem => Boolean(v.shortcode && v.image && v.permalink && v.title))
      .map((v) => ({ ...v, id: v.id || v.shortcode, caption: v.caption || v.title, kind: "video" as const, slideCount: 1 as const }));
    const sorted = sortNewestFirst(videos);
    attempts.push({ via: "studio:reels", status: response.status, bytes: rawText.length, found: sorted.length });
    return sorted;
  } catch (error) {
    attempts.push({ via: "studio:reels", status: null, bytes: 0, found: 0, error: String(error).slice(0, 120) });
    return [];
  }
}

function parseApifyReels(items: unknown): InstagramReelItem[] {
  if (!Array.isArray(items)) return [];
  const videos: InstagramReelItem[] = [];
  const seen = new Set<string>();

  for (const raw of items) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as ApifyReelItem;
    const shortcode = (item.shortCode ?? item.shortcode ?? "").trim();
    const id = String(item.id ?? "").split("_")[0];
    const image = (item.displayUrl ?? item.thumbnailUrl ?? "").trim();
    if (!shortcode || !image || seen.has(shortcode)) continue;
    seen.add(shortcode);
    const caption = (item.caption ?? "").trim();
    videos.push({
      id: /^\d+$/.test(id) ? id : shortcode,
      shortcode,
      permalink: `https://www.instagram.com/reel/${shortcode}/`,
      image,
      title: extractCaptionTitle(caption),
      caption: caption.slice(0, 600),
      publishedAt: typeof item.timestamp === "string" && item.timestamp ? item.timestamp : undefined,
      kind: "video",
      slideCount: 1,
    });
  }

  return sortNewestFirst(videos);
}

async function fetchReelsViaApify(env: InstagramReelsEnv, attempts: FetchAttempt[]): Promise<InstagramReelItem[]> {
  const tokens = [env.APIFY_API, env.APIFY_API_2].filter((token): token is string => Boolean(token));
  if (!tokens.length) return [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const label = `apify:reels#${i + 1}`;
    try {
      const response = await fetch(
        `https://api.apify.com/v2/acts/apify~instagram-reel-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}&timeout=45&memory=256`,
        {
          method: "POST",
          headers: { accept: "application/json", "content-type": "application/json" },
          body: JSON.stringify({ username: [USERNAME], resultsLimit: 12 }),
          signal: AbortSignal.timeout(50_000),
        },
      );
      const rawText = await response.text().catch(() => "");
      if (!response.ok) {
        attempts.push({ via: label, status: response.status, bytes: rawText.length, found: 0, error: rawText.slice(0, 140) });
        continue;
      }
      const parsed = parseApifyReels(JSON.parse(rawText));
      attempts.push({ via: label, status: response.status, bytes: rawText.length, found: parsed.length });
      if (parsed.length > 0) return parsed;
    } catch (error) {
      attempts.push({ via: label, status: null, bytes: 0, found: 0, error: String(error).slice(0, 140) });
    }
  }

  return [];
}

async function fetchReelsFromInstagram(
  env: InstagramReelsEnv,
): Promise<{ videos: InstagramReelItem[]; source: "graph" | "studio" | "live" | "apify" | "cache"; attempts: FetchAttempt[] }> {
  const attempts: FetchAttempt[] = [];

  const graphVideos = await fetchReelsViaMetaGraph(env, attempts);
  if (graphVideos.length > 0) return { videos: graphVideos, source: "graph", attempts };

  const studioVideos = await fetchReelsViaStudio(env, attempts);
  if (studioVideos.length > 0) return { videos: studioVideos, source: "studio", attempts };

  try {
    const response = await fetch(REELS_URL, {
      headers: {
        "User-Agent": GOOGLEBOT_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "fr-FR,fr;q=0.9",
      },
      signal: AbortSignal.timeout(8000),
    });
    const html = response.ok ? await response.text() : "";
    const parsed = html ? parseInstagramReelsHtml(html) : [];
    attempts.push({ via: "direct:reels", status: response.status, bytes: html.length, found: parsed.length });
    if (parsed.length > 0) return { videos: parsed, source: "live", attempts };
  } catch (error) {
    attempts.push({ via: "direct:reels", status: null, bytes: 0, found: 0, error: String(error).slice(0, 120) });
  }

  const apifyVideos = await fetchReelsViaApify(env, attempts);
  if (apifyVideos.length > 0) return { videos: apifyVideos, source: "apify", attempts };

  return { videos: [], source: "cache", attempts };
}

async function readManifest(env: InstagramReelsEnv): Promise<InstagramReelsManifest | null> {
  if (!env.MEDIA_BUCKET) return null;
  try {
    const object = await env.MEDIA_BUCKET.get(MANIFEST_KEY);
    if (!object) return null;
    const data = (await object.json()) as Partial<InstagramReelsManifest>;
    if (!Array.isArray(data.videos)) return null;
    const source = data.source === "graph" || data.source === "studio" || data.source === "apify" || data.source === "live"
      ? data.source
      : "cache";
    return {
      username: data.username || USERNAME,
      profileUrl: data.profileUrl || REELS_URL,
      syncedAt: data.syncedAt || new Date(0).toISOString(),
      source,
      videos: data.videos,
    };
  } catch {
    return null;
  }
}

async function persistCoverToR2(env: InstagramReelsEnv, shortcode: string, sourceUrl: string): Promise<string> {
  if (!env.MEDIA_BUCKET) return sourceUrl;
  const key = `instagram/${shortcode}.jpg`;
  const publicUrl = `${mediaPublicBase(env)}/${key}`;
  try {
    const existing = await env.MEDIA_BUCKET.head(key);
    if (existing) return publicUrl;
    const response = await fetch(sourceUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return sourceUrl;
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength < 1024) return sourceUrl;
    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: {
        contentType: response.headers.get("content-type") || "image/jpeg",
        cacheControl: "public, max-age=31536000, immutable",
      },
    });
    return publicUrl;
  } catch {
    return sourceUrl;
  }
}

export async function syncInstagramReels(
  env: InstagramReelsEnv,
): Promise<{ manifest: InstagramReelsManifest; attempts: FetchAttempt[] }> {
  const previous = await readManifest(env);
  const { videos: fresh, source, attempts } = await fetchReelsFromInstagram(env);
  const nowIso = new Date().toISOString();

  if (!fresh.length) {
    return {
      manifest: previous ?? {
        username: USERNAME,
        profileUrl: REELS_URL,
        syncedAt: nowIso,
        source: "cache",
        videos: [],
      },
      attempts,
    };
  }

  const hydrated: InstagramReelItem[] = [];
  let downloads = 0;
  for (const item of fresh) {
    if (downloads < 12) {
      const storedUrl = await persistCoverToR2(env, item.shortcode, item.image);
      if (storedUrl !== item.image) downloads += 1;
      hydrated.push({ ...item, image: storedUrl });
    } else {
      hydrated.push(item);
    }
  }

  const seen = new Set<string>();
  const merged: InstagramReelItem[] = [];
  for (const item of hydrated) {
    if (seen.has(item.shortcode)) continue;
    seen.add(item.shortcode);
    merged.push(item);
  }
  for (const oldItem of previous?.videos ?? []) {
    if (seen.has(oldItem.shortcode)) continue;
    seen.add(oldItem.shortcode);
    merged.push(oldItem);
  }

  const manifest: InstagramReelsManifest = {
    username: USERNAME,
    profileUrl: REELS_URL,
    syncedAt: nowIso,
    source,
    videos: sortNewestFirst(merged).slice(0, MAX_VIDEOS),
  };

  if (env.MEDIA_BUCKET) {
    await env.MEDIA_BUCKET.put(MANIFEST_KEY, JSON.stringify(manifest), {
      httpMetadata: { contentType: "application/json; charset=utf-8", cacheControl: "public, max-age=300" },
    }).catch(() => undefined);
  }

  return { manifest, attempts };
}

export async function syncInstagramReelsIfStale(env: InstagramReelsEnv): Promise<void> {
  const cached = await readManifest(env);
  const staleMs = env.INSTAGRAM_ACCESS_TOKEN || env.STUDIO_INSTAGRAM_REELS_URL ? OFFICIAL_STALE_MS : SCRAPER_STALE_MS;
  const age = cached ? Date.now() - (Date.parse(cached.syncedAt) || 0) : Infinity;
  if (age < staleMs && (cached?.videos.length ?? 0) > 0) return;
  await syncInstagramReels(env);
}

export async function publicInstagramReelsHandler(context: Context): Promise<Response> {
  const refresh = context.url.searchParams.get("refresh") === "1";
  const debug = context.url.searchParams.get("debug") === "1" || refresh;
  const cached = await readManifest(context.env);

  let manifest: InstagramReelsManifest;
  let attempts: FetchAttempt[] | undefined;

  if (refresh) {
    const result = await syncInstagramReels(context.env);
    manifest = result.manifest;
    attempts = result.attempts;
  } else {
    manifest = cached ?? {
      username: USERNAME,
      profileUrl: REELS_URL,
      syncedAt: new Date(0).toISOString(),
      source: "cache",
      videos: [],
    };
  }

  const body = {
    ok: true,
    username: manifest.username,
    profileUrl: manifest.profileUrl,
    source: manifest.source,
    syncedAt: manifest.syncedAt,
    count: manifest.videos.length,
    videos: manifest.videos,
    ...(debug && attempts ? { attempts } : {}),
  };

  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": refresh ? "no-store" : "public, max-age=300",
    },
  });
}
