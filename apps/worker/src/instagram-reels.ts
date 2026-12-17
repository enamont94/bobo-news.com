/**
 * Synchronisation automatique des vidéos (Reels) Instagram de @bobonewscom.
 *
 * Stocke le manifeste (`instagram/reels.json`) et les miniatures 9:16 durables
 * (`instagram/<shortcode>.jpg`) dans R2 (MEDIA_BUCKET) — zéro lecture D1.
 * Rafraîchi automatiquement par le cron toutes les 15 min et à la demande via
 * GET /social/instagram-reels.
 */

export type InstagramReelItem = {
  id: string;
  shortcode: string;
  permalink: string;
  image: string;
  title: string;
  caption: string;
  kind: "video";
  slideCount: 1;
};

export type InstagramReelsManifest = {
  username: string;
  profileUrl: string;
  syncedAt: string;
  source: "live" | "cache";
  videos: InstagramReelItem[];
};

export type InstagramReelsEnv = {
  MEDIA_BUCKET?: R2Bucket;
  MEDIA_PUBLIC_URL?: string;
  BRIGHT_DATA_API_KEY?: string;
  BRIGHT_DATA_ZONE?: string;
  BRIGHT_DATA_ENDPOINT?: string;
};

type Context = { request: Request; env: InstagramReelsEnv; url: URL; params: Record<string, string> };

const USERNAME = "bobonewscom";
const REELS_URL = `https://www.instagram.com/${USERNAME}/reels/`;
const PROFILE_URL = `https://www.instagram.com/${USERNAME}/`;
const MANIFEST_KEY = "instagram/reels.json";
const STALE_MS = 15 * 60 * 1000;
const MAX_VIDEOS = 24;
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

  return videos.sort((a, b) => compareNumericDesc(a.id, b.id));
}

async function fetchReelsFromInstagram(env: InstagramReelsEnv): Promise<{ videos: InstagramReelItem[]; attempts: FetchAttempt[] }> {
  const attempts: FetchAttempt[] = [];
  const collected = new Map<string, InstagramReelItem>();

  for (const targetUrl of [REELS_URL, PROFILE_URL]) {
    for (const ua of BOT_USER_AGENTS) {
      const label = `${targetUrl.endsWith("/reels/") ? "reels" : "profile"}:${ua.includes("bingbot") ? "bing" : ua.includes("Android") ? "gbot-mob" : "gbot"}`;
      try {
        const response = await fetch(targetUrl, {
          headers: {
            "User-Agent": ua,
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "fr-FR,fr;q=0.9",
          },
          signal: AbortSignal.timeout(9000),
        });
        const html = response.ok ? await response.text() : "";
        const parsed = html ? parseInstagramReelsHtml(html) : [];
        attempts.push({ via: label, status: response.status, bytes: html.length, found: parsed.length });
        for (const item of parsed) {
          if (!collected.has(item.shortcode)) collected.set(item.shortcode, item);
        }
        if (collected.size >= 4) {
          return { videos: [...collected.values()].sort((a, b) => compareNumericDesc(a.id, b.id)), attempts };
        }
      } catch (error) {
        attempts.push({ via: label, status: null, bytes: 0, found: 0, error: String(error).slice(0, 120) });
      }
    }
  }

  // Secours optionnel via Bright Data si la récupération directe n'a rien renvoyé.
  if (collected.size === 0 && env.BRIGHT_DATA_API_KEY) {
    const endpoint = env.BRIGHT_DATA_ENDPOINT ?? "https://api.brightdata.com/request";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          authorization: `Bearer ${env.BRIGHT_DATA_API_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          zone: env.BRIGHT_DATA_ZONE ?? "bobo_news_images",
          url: REELS_URL,
          format: "raw",
        }),
        signal: AbortSignal.timeout(20_000),
      });
      const html = response.ok ? await response.text() : "";
      const parsed = html ? parseInstagramReelsHtml(html) : [];
      attempts.push({ via: "brightdata:reels", status: response.status, bytes: html.length, found: parsed.length });
      for (const item of parsed) {
        if (!collected.has(item.shortcode)) collected.set(item.shortcode, item);
      }
    } catch (error) {
      attempts.push({ via: "brightdata:reels", status: null, bytes: 0, found: 0, error: String(error).slice(0, 120) });
    }
  }

  return { videos: [...collected.values()].sort((a, b) => compareNumericDesc(a.id, b.id)), attempts };
}

async function readManifest(env: InstagramReelsEnv): Promise<InstagramReelsManifest | null> {
  if (!env.MEDIA_BUCKET) return null;
  try {
    const object = await env.MEDIA_BUCKET.get(MANIFEST_KEY);
    if (!object) return null;
    const data = (await object.json()) as Partial<InstagramReelsManifest>;
    if (!Array.isArray(data.videos)) return null;
    return {
      username: data.username || USERNAME,
      profileUrl: data.profileUrl || REELS_URL,
      syncedAt: data.syncedAt || new Date(0).toISOString(),
      source: "cache",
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
      signal: AbortSignal.timeout(8000),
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

export async function syncInstagramReels(env: InstagramReelsEnv): Promise<{ manifest: InstagramReelsManifest; attempts: FetchAttempt[] }> {
  const previous = await readManifest(env);
  const { videos: fresh, attempts } = await fetchReelsFromInstagram(env);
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

  // Stocke les couvertures des nouvelles vidéos sur R2 (max 6 téléchargements par synchro).
  const hydrated: InstagramReelItem[] = [];
  let downloads = 0;
  for (const item of fresh) {
    if (downloads < 6) {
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

  merged.sort((a, b) => compareNumericDesc(a.id, b.id));
  const manifest: InstagramReelsManifest = {
    username: USERNAME,
    profileUrl: REELS_URL,
    syncedAt: nowIso,
    source: "live",
    videos: merged.slice(0, MAX_VIDEOS),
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
  const age = cached ? Date.now() - (Date.parse(cached.syncedAt) || 0) : Infinity;
  if (age < STALE_MS && (cached?.videos.length ?? 0) > 0) return;
  await syncInstagramReels(env);
}

export async function publicInstagramReelsHandler(context: Context): Promise<Response> {
  const refresh = context.url.searchParams.get("refresh") === "1";
  const debug = context.url.searchParams.get("debug") === "1" || refresh;
  const cached = refresh ? null : await readManifest(context.env);
  const age = cached ? Date.now() - (Date.parse(cached.syncedAt) || 0) : Infinity;

  let manifest: InstagramReelsManifest;
  let attempts: FetchAttempt[] | undefined;

  if (!cached || age >= STALE_MS || !cached.videos.length) {
    const result = await syncInstagramReels(context.env);
    manifest = result.manifest;
    attempts = result.attempts;
  } else {
    manifest = cached;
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
