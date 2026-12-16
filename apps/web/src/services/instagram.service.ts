import "server-only";

import archive from "@/data/instagram-posts.generated.json";

export type InstagramPostKind = "image" | "carousel" | "video";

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
};

const USERNAME = "bobonewscom";
const PROFILE_URL = `https://www.instagram.com/${USERNAME}/`;
const GOOGLEBOT_UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const REVALIDATE_SECONDS = 1800;
const SHORTCODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

type RawImageCandidate = { width?: number; height?: number; url?: string };
type RawInstagramNode = {
  pk?: string | number;
  image_versions2?: { candidates?: RawImageCandidate[] };
  caption?: { text?: string } | null;
  carousel_media?: unknown[] | null;
  media_type?: number;
};

/**
 * Publications Instagram de @bobonewscom : combine l'archive locale (images
 * stockées dans public/instagram/, garanties sans expiration) avec une lecture
 * distante mise en cache 30 min pour afficher automatiquement les nouveaux posts.
 */
export async function getInstagramFeed(): Promise<InstagramFeed> {
  const storedPosts: InstagramPost[] = (archive.posts ?? []).map((post) => ({
    id: post.id,
    shortcode: post.shortcode,
    permalink: post.permalink,
    image: post.image,
    title: post.title,
    caption: post.caption,
    kind: (post.kind === "video" || post.kind === "carousel" ? post.kind : "image") as InstagramPostKind,
    slideCount: post.slideCount ?? 1,
  }));

  const storedByShortcode = new Map(storedPosts.map((post) => [post.shortcode, post]));
  const live = await fetchLiveInstagramProfile();

  if (!live || !live.posts.length) {
    return {
      username: archive.username || USERNAME,
      profileUrl: archive.profileUrl || PROFILE_URL,
      avatar: archive.avatar || "/logo-mark.png",
      totalPosts: archive.totalPosts || storedPosts.length,
      posts: storedPosts,
    };
  }

  const seen = new Set<string>();
  const merged: InstagramPost[] = [];

  for (const livePost of live.posts) {
    if (seen.has(livePost.shortcode)) continue;
    seen.add(livePost.shortcode);
    // Pour un post déjà archivé, on privilégie l'image locale servie par le CDN du site.
    const archived = storedByShortcode.get(livePost.shortcode);
    merged.push(archived ? { ...livePost, image: archived.image } : livePost);
  }

  for (const storedPost of storedPosts) {
    if (seen.has(storedPost.shortcode)) continue;
    seen.add(storedPost.shortcode);
    merged.push(storedPost);
  }

  return {
    username: archive.username || USERNAME,
    profileUrl: archive.profileUrl || PROFILE_URL,
    avatar: archive.avatar || "/logo-mark.png",
    totalPosts: Math.max(live.totalPosts ?? 0, archive.totalPosts ?? 0, merged.length),
    posts: merged.slice(0, 24),
  };
}

async function fetchLiveInstagramProfile(): Promise<{ totalPosts?: number; posts: InstagramPost[] } | null> {
  try {
    const response = await fetch(PROFILE_URL, {
      headers: { "User-Agent": GOOGLEBOT_UA, "Accept-Language": "fr-FR,fr;q=0.9" },
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return null;
    const html = await response.text();
    return parseInstagramProfileHtml(html);
  } catch {
    return null;
  }
}

export function parseInstagramProfileHtml(html: string): { totalPosts?: number; posts: InstagramPost[] } {
  let totalPosts: number | undefined;
  const descMatch = html.match(/property="og:description"\s+content="([^"]*)"/);
  if (descMatch) {
    const countMatch = descMatch[1].match(/([\d\s,.]+)\s+Posts?/i);
    if (countMatch) {
      const digits = countMatch[1].replace(/[^\d]/g, "");
      if (digits) totalPosts = Number.parseInt(digits, 10);
    }
  }

  const rawNodes: RawInstagramNode[] = [];
  const seenPks = new Set<string>();

  const walk = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }
    const record = value as Record<string, unknown>;
    if ("image_versions2" in record && "pk" in record) {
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

  const posts: InstagramPost[] = [];
  for (const node of rawNodes) {
    const pk = String(node.pk ?? "").split("_")[0];
    const image = pickCandidateUrl(node.image_versions2?.candidates);
    if (!pk || !image) continue;
    const shortcode = pkToShortcode(pk);
    if (!shortcode) continue;
    const caption = (node.caption?.text ?? "").trim();
    const slides = Array.isArray(node.carousel_media) ? node.carousel_media.length : 0;
    const kind: InstagramPostKind = node.media_type === 2 ? "video" : slides > 1 || node.media_type === 8 ? "carousel" : "image";
    posts.push({
      id: pk,
      shortcode,
      permalink: `https://www.instagram.com/p/${shortcode}/`,
      image,
      title: extractCaptionTitle(caption),
      caption: caption.slice(0, 600),
      kind,
      slideCount: slides > 1 ? slides : 1,
    });
  }

  return { totalPosts, posts };
}

function pickCandidateUrl(candidates: RawImageCandidate[] | undefined): string | null {
  if (!candidates?.length) return null;
  for (const width of [720, 640, 1080]) {
    const match = candidates.find((candidate) => candidate.width === width && candidate.url);
    if (match?.url) return match.url;
  }
  return candidates.find((candidate) => Boolean(candidate.url))?.url ?? null;
}

function extractCaptionTitle(caption: string): string {
  for (const rawLine of caption.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+/g, " ").trim();
    if (line && !line.startsWith("#")) return line.slice(0, 160);
  }
  return "Publication Bobo News";
}

/** Convertit un identifiant numérique Instagram (pk) en shortcode d'URL (/p/<code>/). */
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
