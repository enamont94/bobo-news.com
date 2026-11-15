/**
 * Réseaux sociaux de Bobo News, gérés depuis l'administration (/admin/reseaux).
 *
 * - Comptes : l'adresse publique de chaque compte officiel est enregistrée en
 *   base (table D1 `social_accounts`) et modifiable sans redéployer le site.
 * - Statistiques : abonnés, nombre de publications et derniers posts, relus
 *   auprès de l'API officielle de chaque réseau (toutes les 6 heures, ou à la
 *   demande).
 * - Publication : chaque nouvel article peut être publié automatiquement sur
 *   les réseaux où la case « publication automatique » est cochée, ou à la
 *   demande depuis l'administration. Journal dans `social_posts`.
 *
 * Les clés d'accès aux API ne sont JAMAIS stockées en base ni transmises par
 * l'administration : ce sont des secrets du Worker (`wrangler secret put …`).
 * L'administration affiche seulement si chaque réseau est connecté.
 */
import { logAgent } from "./agent-logs";

export type SocialPlatform =
  | "facebook"
  | "instagram"
  | "threads"
  | "x"
  | "linkedin"
  | "tiktok"
  | "youtube"
  | "bluesky"
  | "telegram"
  | "whatsapp";

export type SocialEnv = {
  DB: D1Database;
  ADMIN_SECRET?: string;
  PUBLIC_SITE_URL?: string;
  MEDIA_BUCKET?: R2Bucket;
  MEDIA_PUBLIC_URL?: string;
  IMAGES?: ImagesBinding;
  // Facebook (Page) et Instagram (compte professionnel relié à la Page)
  FACEBOOK_PAGE_ID?: string;
  FACEBOOK_PAGE_TOKEN?: string;
  INSTAGRAM_USER_ID?: string;
  INSTAGRAM_TOKEN?: string;
  // Threads
  THREADS_USER_ID?: string;
  THREADS_TOKEN?: string;
  // X (OAuth 1.0a, application avec droits « Read and write »)
  X_API_KEY?: string;
  X_API_SECRET?: string;
  X_ACCESS_TOKEN?: string;
  X_ACCESS_SECRET?: string;
  // LinkedIn (page entreprise)
  LINKEDIN_ORG_ID?: string;
  LINKEDIN_TOKEN?: string;
  LINKEDIN_API_VERSION?: string;
  // TikTok (statistiques seulement)
  TIKTOK_CLIENT_KEY?: string;
  TIKTOK_CLIENT_SECRET?: string;
  TIKTOK_REFRESH_TOKEN?: string;
  // YouTube (statistiques seulement)
  YOUTUBE_API_KEY?: string;
  YOUTUBE_CHANNEL_ID?: string;
  // Bluesky (statistiques publiques ; publication avec un mot de passe d'application)
  BLUESKY_HANDLE?: string;
  BLUESKY_APP_PASSWORD?: string;
  // Telegram (bot administrateur de la chaîne)
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
};

type Context = { request: Request; env: SocialEnv; url: URL; params: Record<string, string> };

type PlatformInfo = {
  label: string;
  hosts: RegExp;
  /** Secrets nécessaires aux statistiques (vide = API publique). null = pas de statistiques. */
  statsSecrets: Array<keyof SocialEnv> | null;
  /** Secrets nécessaires à la publication. null = publication automatique impossible. */
  publishSecrets: Array<keyof SocialEnv> | null;
  /** Mode d'emploi affiché dans l'administration. */
  setup: string;
  /** Exemple d'adresse de profil. */
  example: string;
  /** Publication confiée au Studio Bobo News (gestion) : ici, statistiques seulement, pour éviter les doublons. */
  studio?: boolean;
};

/** Adresse du Studio Bobo News, qui publie sur Facebook, Instagram, TikTok et X. */
export const STUDIO_URL = "https://gestionbobo-newscom.vercel.app";

const GRAPH = "https://graph.facebook.com/v23.0";
const THREADS = "https://graph.threads.net/v1.0";

export const PLATFORMS: Record<SocialPlatform, PlatformInfo> = {
  facebook: {
    example: "https://www.facebook.com/bobonews",
    label: "Facebook",
    hosts: /(^|\.)(facebook\.com|fb\.com)$/,
    statsSecrets: ["FACEBOOK_PAGE_ID", "FACEBOOK_PAGE_TOKEN"],
    publishSecrets: null,
    studio: true,
    setup: "La publication sur Facebook passe par le Studio Bobo News. Ici, seulement les statistiques : avec l'application Meta du Studio, générez un jeton de Page (droits pages_read_engagement et pages_show_list), puis enregistrez FACEBOOK_PAGE_ID et FACEBOOK_PAGE_TOKEN.",
  },
  instagram: {
    example: "https://www.instagram.com/bobonews",
    label: "Instagram",
    hosts: /(^|\.)instagram\.com$/,
    statsSecrets: ["INSTAGRAM_USER_ID"],
    publishSecrets: null,
    studio: true,
    setup: "La publication sur Instagram (carrousels et stories) passe par le Studio Bobo News. Ici, seulement les statistiques : enregistrez INSTAGRAM_USER_ID ; le jeton de la Page Facebook (droit instagram_basic) sert aussi pour Instagram, sauf si vous enregistrez INSTAGRAM_TOKEN.",
  },
  threads: {
    example: "https://www.threads.net/@bobonews",
    label: "Threads",
    hosts: /(^|\.)threads\.(net|com)$/,
    statsSecrets: ["THREADS_USER_ID", "THREADS_TOKEN"],
    publishSecrets: ["THREADS_USER_ID", "THREADS_TOKEN"],
    setup: "Dans l'application Meta, ajoutez le produit Threads (droits threads_basic, threads_content_publish, threads_manage_insights), générez un jeton longue durée et enregistrez THREADS_USER_ID et THREADS_TOKEN.",
  },
  x: {
    example: "https://x.com/bobonews",
    label: "X",
    hosts: /(^|\.)(x\.com|twitter\.com)$/,
    statsSecrets: ["X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET"],
    publishSecrets: null,
    studio: true,
    setup: "La publication sur X (fil horaire et alertes) passe par le Studio Bobo News. Ici, seulement le nombre d'abonnés : générez les clés en lecture du compte Bobo News (X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET). Chaque lecture est facturée par X : vous pouvez aussi vous en passer.",
  },
  linkedin: {
    example: "https://www.linkedin.com/company/bobonews",
    label: "LinkedIn",
    hosts: /(^|\.)linkedin\.com$/,
    statsSecrets: ["LINKEDIN_ORG_ID", "LINKEDIN_TOKEN"],
    publishSecrets: ["LINKEDIN_ORG_ID", "LINKEDIN_TOKEN"],
    setup: "Sur linkedin.com/developers, créez une application reliée à la page Bobo News, demandez le produit « Community Management API » (droits w_organization_social et r_organization_social), puis enregistrez LINKEDIN_ORG_ID (numéro de la page) et LINKEDIN_TOKEN.",
  },
  tiktok: {
    example: "https://www.tiktok.com/@bobonews",
    label: "TikTok",
    hosts: /(^|\.)tiktok\.com$/,
    statsSecrets: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET", "TIKTOK_REFRESH_TOKEN"],
    publishSecrets: null,
    studio: true,
    setup: "Sur developers.tiktok.com, créez une application avec Login Kit (droits user.info.basic et user.info.stats), connectez le compte Bobo News une fois, puis enregistrez TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET et TIKTOK_REFRESH_TOKEN. Les carrousels TikTok sont publiés par le Studio Bobo News.",
  },
  youtube: {
    example: "https://www.youtube.com/@bobonews",
    label: "YouTube",
    hosts: /(^|\.)youtube\.com$/,
    statsSecrets: ["YOUTUBE_API_KEY"],
    publishSecrets: null,
    setup: "Dans Google Cloud Console, activez « YouTube Data API v3 » et créez une clé d'API, puis enregistrez YOUTUBE_API_KEY. La chaîne est trouvée à partir de son adresse (ou de YOUTUBE_CHANNEL_ID).",
  },
  bluesky: {
    example: "https://bsky.app/profile/bobonews.bsky.social",
    label: "Bluesky",
    hosts: /(^|\.)bsky\.app$/,
    statsSecrets: [],
    publishSecrets: ["BLUESKY_APP_PASSWORD"],
    setup: "Les statistiques sont publiques : il suffit de l'adresse du profil. Pour publier, créez un mot de passe d'application (Réglages › Confidentialité et sécurité › Mots de passe d'application) et enregistrez BLUESKY_APP_PASSWORD.",
  },
  telegram: {
    example: "https://t.me/bobonews",
    label: "Telegram",
    hosts: /(^|\.)(t\.me|telegram\.me)$/,
    statsSecrets: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"],
    publishSecrets: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"],
    setup: "Créez un bot avec @BotFather, ajoutez-le comme administrateur de la chaîne, puis enregistrez TELEGRAM_BOT_TOKEN et TELEGRAM_CHAT_ID (par exemple @bobonews).",
  },
  whatsapp: {
    example: "https://whatsapp.com/channel/…",
    label: "WhatsApp",
    hosts: /(^|\.)(whatsapp\.com|wa\.me)$/,
    statsSecrets: null,
    publishSecrets: null,
    setup: "WhatsApp n'offre pas d'API pour les chaînes : enregistrez l'adresse de la chaîne pour l'afficher sur le site et publiez depuis l'espace Diffusion.",
  },
};

export const PLATFORM_IDS = Object.keys(PLATFORMS) as SocialPlatform[];

const STATS_TTL_MS = 6 * 3_600_000;
const AUTO_WINDOW_MS = 24 * 3_600_000;
const MAX_AUTO_PER_PLATFORM = 2;
const MAX_ATTEMPTS = 3;
const FETCH_TIMEOUT_MS = 15_000;

export type RecentPost = { url: string | null; text: string; publishedAt: string | null; likes?: number | null; comments?: number | null };
export type SocialStats = { name?: string | null; followers: number | null; posts: number | null; recent: RecentPost[] };

type AccountRow = {
  platform: SocialPlatform;
  url: string | null;
  enabled: number;
  auto_publish: number;
  auto_publish_since: string | null;
  profile_name: string | null;
  followers: number | null;
  posts_count: number | null;
  recent_posts: string | null;
  stats_error: string | null;
  stats_updated_at: string | null;
  updated_at: string;
};

type PostRow = {
  id: string;
  article_slug: string;
  article_title: string;
  platform: SocialPlatform;
  status: "pending" | "sent" | "failed";
  attempts: number;
  trigger: "auto" | "manual";
  external_url: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export type SocialArticle = { slug: string; title: string; excerpt: string; category: string | null; imageUrl: string | null; tags: string[]; publishedAt: string | null };

// ---------------------------------------------------------------------------
// Schéma

const schemaReady = new WeakMap<D1Database, Promise<void>>();

export function ensureSocialSchema(env: Pick<SocialEnv, "DB">) {
  const existing = schemaReady.get(env.DB);
  if (existing) return existing;
  const promise = (async () => {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS social_accounts (
        platform TEXT PRIMARY KEY,
        url TEXT,
        enabled INTEGER NOT NULL DEFAULT 1,
        auto_publish INTEGER NOT NULL DEFAULT 0,
        auto_publish_since TEXT,
        profile_name TEXT,
        followers INTEGER,
        posts_count INTEGER,
        recent_posts TEXT,
        stats_error TEXT,
        stats_updated_at TEXT,
        updated_at TEXT NOT NULL
      )
    `).run();
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS social_posts (
        id TEXT PRIMARY KEY,
        article_slug TEXT NOT NULL,
        article_title TEXT NOT NULL,
        platform TEXT NOT NULL,
        status TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 1,
        trigger TEXT NOT NULL DEFAULT 'auto',
        external_id TEXT,
        external_url TEXT,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(article_slug, platform)
      )
    `).run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_social_posts_updated ON social_posts(updated_at)").run();
  })().catch((error) => {
    schemaReady.delete(env.DB);
    throw error;
  });
  schemaReady.set(env.DB, promise);
  return promise;
}

// ---------------------------------------------------------------------------
// Utilitaires purs (testés)

export function isValidAccountUrl(platform: SocialPlatform, value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && PLATFORMS[platform].hosts.test(url.hostname.toLowerCase()) && url.pathname.length > 1;
  } catch {
    return false;
  }
}

/** Identifiant de profil lu dans l'adresse (« @bobonews », « bobonews.bsky.social »…). */
export function handleFromUrl(platform: SocialPlatform, value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const parts = new URL(value).pathname.split("/").filter(Boolean);
    if (platform === "bluesky") return parts[0] === "profile" && parts[1] ? parts[1] : null;
    if (platform === "youtube") {
      if (parts[0] === "channel" && parts[1]) return parts[1];
      if (parts[0]?.startsWith("@")) return parts[0];
      return null;
    }
    if (platform === "telegram") return parts[0] && parts[0] !== "s" ? `@${parts[0]}` : parts[1] ? `@${parts[1]}` : null;
    return parts[0] ? parts[0].replace(/^@/, "") : null;
  } catch {
    return null;
  }
}

export function hasSecrets(env: SocialEnv, names: Array<keyof SocialEnv> | null) {
  return Array.isArray(names) && names.every((name) => Boolean(env[name]));
}

export function capabilities(env: SocialEnv, platform: SocialPlatform, url?: string | null) {
  const info = PLATFORMS[platform];
  let canStats = hasSecrets(env, info.statsSecrets);
  let canPublish = hasSecrets(env, info.publishSecrets);
  // Instagram : jeton propre ou jeton de la Page Facebook.
  if (platform === "instagram") {
    const token = Boolean(env.INSTAGRAM_TOKEN || env.FACEBOOK_PAGE_TOKEN);
    canStats &&= token;
    canPublish &&= token;
  }
  // Bluesky : l'identifiant vient de l'adresse du profil, ou de BLUESKY_HANDLE.
  if (platform === "bluesky") {
    const handle = Boolean(env.BLUESKY_HANDLE || handleFromUrl("bluesky", url));
    canStats &&= handle;
    canPublish &&= handle;
  }
  // YouTube : il faut connaître la chaîne.
  if (platform === "youtube") canStats &&= Boolean(env.YOUTUBE_CHANNEL_ID || handleFromUrl("youtube", url));
  const missing = [...new Set([...(info.statsSecrets ?? []), ...(info.publishSecrets ?? [])])].filter((name) => !env[name]);
  return { canStats, canPublish, publishSupported: info.publishSecrets !== null, statsSupported: info.statsSecrets !== null, studio: Boolean(info.studio), missing };
}

export function siteUrl(env: Pick<SocialEnv, "PUBLIC_SITE_URL">) {
  return (env.PUBLIC_SITE_URL ?? "https://bobo-news.com").replace(/\/$/, "");
}

/** Adresse de l'article marquée pour la mesure d'audience (même règle que le site). */
export function taggedArticleUrl(base: string, slug: string, network: string) {
  const url = new URL(`${base}/articles/${encodeURIComponent(slug)}`);
  url.searchParams.set("utm_source", network);
  url.searchParams.set("utm_medium", "social");
  url.searchParams.set("utm_campaign", "auto");
  return url.toString();
}

export function hashtags(tags: string[] = [], category?: string | null, max = 5) {
  const values = [...tags, category ?? "", "BoboNews"].map((tag) =>
    tag.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/gi, " ").trim().split(/\s+/).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(""),
  );
  return [...new Set(values.filter((value) => value.length > 2 && value.length < 30))].slice(0, max).map((value) => `#${value}`);
}

function clipText(value: string, max: number) {
  const chars = [...value];
  return chars.length <= max ? value : `${chars.slice(0, max - 1).join("").trimEnd()}…`;
}

/** Texte publié sur chaque réseau. */
export function captionFor(platform: SocialPlatform, article: SocialArticle, link: string) {
  const excerpt = clipText(article.excerpt.replace(/\s+/g, " ").trim(), 400);
  const tags = hashtags(article.tags, article.category);
  switch (platform) {
    case "x":
      // Un lien compte pour 23 caractères sur X.
      return `${clipText(article.title, 280 - 24)} ${link}`;
    case "bluesky":
      // La carte de lien est jointe à part ; 300 caractères au plus.
      return clipText(`${article.title}\n\n${tags.slice(0, 2).join(" ")}`.trim(), 300);
    case "threads":
      return clipText(`${article.title}\n\n${excerpt}`, 480);
    case "linkedin":
      return `${article.title}\n\n${excerpt}\n\n${tags.slice(0, 3).join(" ")}`.trim();
    case "instagram":
      return clipText(`${article.title}\n\n${excerpt}\n\nL'article complet : lien en bio · bobo-news.com\n\n${tags.join(" ")}`, 2200);
    case "telegram":
      return `<b>${escapeHtml(article.title)}</b>\n\n${escapeHtml(excerpt)}\n\n${escapeHtml(link)}`;
    default:
      return `${article.title}\n\n${excerpt}`;
  }
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function rfc3986(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** En-tête OAuth 1.0a (HMAC-SHA1) pour l'API X. */
export async function oauth1Header(
  method: string,
  rawUrl: string,
  keys: { consumerKey: string; consumerSecret: string; token: string; tokenSecret: string },
  nonce = crypto.randomUUID().replace(/-/g, ""),
  timestamp = Math.floor(Date.now() / 1000).toString(),
) {
  const url = new URL(rawUrl);
  const oauth: Record<string, string> = {
    oauth_consumer_key: keys.consumerKey,
    oauth_nonce: nonce,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: timestamp,
    oauth_token: keys.token,
    oauth_version: "1.0",
  };
  const params = [...Object.entries(oauth), ...url.searchParams.entries()]
    .map(([key, value]) => [rfc3986(key), rfc3986(value)] as const)
    .sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const base = `${url.origin}${url.pathname}`;
  const signatureBase = [method.toUpperCase(), rfc3986(base), rfc3986(params)].join("&");
  const signingKey = `${rfc3986(keys.consumerSecret)}&${rfc3986(keys.tokenSecret)}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(signingKey), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const signature = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signatureBase)))));
  oauth.oauth_signature = signature;
  return `OAuth ${Object.entries(oauth).map(([k, v]) => `${rfc3986(k)}="${rfc3986(v)}"`).join(", ")}`;
}

/** Version de l'API LinkedIn : celle d'il y a deux mois (les versions vivent un an). */
export function linkedinVersion(env: Pick<SocialEnv, "LINKEDIN_API_VERSION">, now = new Date()) {
  if (env.LINKEDIN_API_VERSION && /^\d{6}$/.test(env.LINKEDIN_API_VERSION)) return env.LINKEDIN_API_VERSION;
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1));
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Accès HTTP

class SocialApiError extends Error {}

async function api<T>(url: string, init: RequestInit = {}): Promise<{ data: T; headers: Headers }> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  } catch (error) {
    const timeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    throw new SocialApiError(`${new URL(url).hostname} ${timeout ? "ne répond pas (délai dépassé)" : "est injoignable"}. Réessayez plus tard.`);
  }
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!response.ok) {
    const body = data as { error?: { message?: string } | string; message?: string; detail?: string; title?: string; description?: string; errors?: Array<{ message?: string }> } | null;
    const message =
      (typeof body?.error === "object" ? body.error?.message : typeof body?.error === "string" ? body.error : undefined) ??
      body?.message ?? body?.detail ?? body?.description ?? body?.errors?.[0]?.message ?? body?.title ?? `HTTP ${response.status}`;
    throw new SocialApiError(`${response.status} · ${String(message).slice(0, 300)}`);
  }
  return { data: data as T, headers: response.headers };
}

function form(values: Record<string, string>) {
  return { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(values).toString() };
}

function jsonBody(values: unknown, headers: Record<string, string> = {}) {
  return { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(values) };
}

function num(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

function xKeys(env: SocialEnv) {
  return { consumerKey: env.X_API_KEY!, consumerSecret: env.X_API_SECRET!, token: env.X_ACCESS_TOKEN!, tokenSecret: env.X_ACCESS_SECRET! };
}

function linkedinHeaders(env: SocialEnv) {
  return { Authorization: `Bearer ${env.LINKEDIN_TOKEN}`, "LinkedIn-Version": linkedinVersion(env), "X-Restli-Protocol-Version": "2.0.0" };
}

function igToken(env: SocialEnv) {
  return env.INSTAGRAM_TOKEN ?? env.FACEBOOK_PAGE_TOKEN ?? "";
}

function blueskyHandle(env: SocialEnv, url: string | null) {
  return (env.BLUESKY_HANDLE ?? handleFromUrl("bluesky", url) ?? "").replace(/^@/, "");
}

// ---------------------------------------------------------------------------
// Statistiques

export async function fetchStats(env: SocialEnv, platform: SocialPlatform, accountUrl: string | null): Promise<SocialStats> {
  switch (platform) {
    case "facebook": {
      const token = encodeURIComponent(env.FACEBOOK_PAGE_TOKEN!);
      const page = await api<{ name?: string; fan_count?: number; followers_count?: number }>(`${GRAPH}/${env.FACEBOOK_PAGE_ID}?fields=name,fan_count,followers_count&access_token=${token}`);
      const posts = await api<{ data?: Array<{ message?: string; permalink_url?: string; created_time?: string }> }>(`${GRAPH}/${env.FACEBOOK_PAGE_ID}/posts?fields=message,permalink_url,created_time&limit=5&access_token=${token}`).catch(() => null);
      return {
        name: page.data.name ?? null,
        followers: num(page.data.followers_count ?? page.data.fan_count),
        posts: null,
        recent: (posts?.data.data ?? []).map((post) => ({ url: post.permalink_url ?? null, text: post.message ?? "", publishedAt: post.created_time ?? null })),
      };
    }
    case "instagram": {
      const token = encodeURIComponent(igToken(env));
      const user = await api<{ username?: string; followers_count?: number; media_count?: number }>(`${GRAPH}/${env.INSTAGRAM_USER_ID}?fields=username,followers_count,media_count&access_token=${token}`);
      const media = await api<{ data?: Array<{ caption?: string; permalink?: string; timestamp?: string; like_count?: number; comments_count?: number }> }>(`${GRAPH}/${env.INSTAGRAM_USER_ID}/media?fields=caption,permalink,timestamp,like_count,comments_count&limit=5&access_token=${token}`).catch(() => null);
      return {
        name: user.data.username ? `@${user.data.username}` : null,
        followers: num(user.data.followers_count),
        posts: num(user.data.media_count),
        recent: (media?.data.data ?? []).map((item) => ({ url: item.permalink ?? null, text: item.caption ?? "", publishedAt: item.timestamp ?? null, likes: num(item.like_count), comments: num(item.comments_count) })),
      };
    }
    case "threads": {
      const token = encodeURIComponent(env.THREADS_TOKEN!);
      const profile = await api<{ username?: string }>(`${THREADS}/${env.THREADS_USER_ID}?fields=username&access_token=${token}`);
      const insights = await api<{ data?: Array<{ name?: string; total_value?: { value?: number } }> }>(`${THREADS}/${env.THREADS_USER_ID}/threads_insights?metric=followers_count&access_token=${token}`).catch(() => null);
      const threads = await api<{ data?: Array<{ text?: string; permalink?: string; timestamp?: string }> }>(`${THREADS}/${env.THREADS_USER_ID}/threads?fields=text,permalink,timestamp&limit=5&access_token=${token}`).catch(() => null);
      return {
        name: profile.data.username ? `@${profile.data.username}` : null,
        followers: num(insights?.data.data?.find((metric) => metric.name === "followers_count")?.total_value?.value),
        posts: null,
        recent: (threads?.data.data ?? []).map((item) => ({ url: item.permalink ?? null, text: item.text ?? "", publishedAt: item.timestamp ?? null })),
      };
    }
    case "x": {
      // Seul le profil est lu : l'offre gratuite de l'API X limite fortement les lectures.
      const url = "https://api.x.com/2/users/me?user.fields=public_metrics,username,name";
      const me = await api<{ data?: { username?: string; public_metrics?: { followers_count?: number; tweet_count?: number } } }>(url, { headers: { Authorization: await oauth1Header("GET", url, xKeys(env)) } });
      return { name: me.data.data?.username ? `@${me.data.data.username}` : null, followers: num(me.data.data?.public_metrics?.followers_count), posts: num(me.data.data?.public_metrics?.tweet_count), recent: [] };
    }
    case "linkedin": {
      const urn = encodeURIComponent(`urn:li:organization:${env.LINKEDIN_ORG_ID}`);
      const size = await api<{ firstDegreeSize?: number }>(`https://api.linkedin.com/rest/networkSizes/${urn}?edgeType=COMPANY_FOLLOWED_BY_MEMBER`, { headers: linkedinHeaders(env) });
      return { name: null, followers: num(size.data.firstDegreeSize), posts: null, recent: [] };
    }
    case "tiktok": {
      const tokenResponse = await api<{ access_token?: string }>("https://open.tiktokapis.com/v2/oauth/token/", form({ client_key: env.TIKTOK_CLIENT_KEY!, client_secret: env.TIKTOK_CLIENT_SECRET!, grant_type: "refresh_token", refresh_token: env.TIKTOK_REFRESH_TOKEN! }));
      if (!tokenResponse.data.access_token) throw new SocialApiError("TikTok n'a pas renvoyé de jeton : reconnectez le compte et mettez à jour TIKTOK_REFRESH_TOKEN.");
      const info = await api<{ data?: { user?: { display_name?: string; follower_count?: number; video_count?: number } } }>("https://open.tiktokapis.com/v2/user/info/?fields=display_name,follower_count,video_count", { headers: { Authorization: `Bearer ${tokenResponse.data.access_token}` } });
      const user = info.data.data?.user;
      return { name: user?.display_name ?? null, followers: num(user?.follower_count), posts: num(user?.video_count), recent: [] };
    }
    case "youtube": {
      const key = encodeURIComponent(env.YOUTUBE_API_KEY!);
      const handle = env.YOUTUBE_CHANNEL_ID ?? handleFromUrl("youtube", accountUrl) ?? "";
      const selector = handle.startsWith("@") ? `forHandle=${encodeURIComponent(handle)}` : `id=${encodeURIComponent(handle)}`;
      const channels = await api<{ items?: Array<{ snippet?: { title?: string }; statistics?: { subscriberCount?: string; videoCount?: string }; contentDetails?: { relatedPlaylists?: { uploads?: string } } }> }>(`https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&${selector}&key=${key}`);
      const channel = channels.data.items?.[0];
      if (!channel) throw new SocialApiError("Chaîne YouTube introuvable : vérifiez l'adresse (youtube.com/@nom ou youtube.com/channel/UC…).");
      const uploads = channel.contentDetails?.relatedPlaylists?.uploads;
      const videos = uploads
        ? await api<{ items?: Array<{ snippet?: { title?: string; publishedAt?: string; resourceId?: { videoId?: string } } }> }>(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=5&playlistId=${encodeURIComponent(uploads)}&key=${key}`).catch(() => null)
        : null;
      return {
        name: channel.snippet?.title ?? null,
        followers: num(channel.statistics?.subscriberCount),
        posts: num(channel.statistics?.videoCount),
        recent: (videos?.data.items ?? []).map((item) => ({ url: item.snippet?.resourceId?.videoId ? `https://www.youtube.com/watch?v=${item.snippet.resourceId.videoId}` : null, text: item.snippet?.title ?? "", publishedAt: item.snippet?.publishedAt ?? null })),
      };
    }
    case "bluesky": {
      const actor = encodeURIComponent(blueskyHandle(env, accountUrl));
      const profile = await api<{ handle?: string; displayName?: string; followersCount?: number; postsCount?: number }>(`https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${actor}`);
      const feed = await api<{ feed?: Array<{ post?: { uri?: string; author?: { handle?: string }; record?: { text?: string; createdAt?: string }; likeCount?: number; replyCount?: number } }> }>(`https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${actor}&limit=5&filter=posts_no_replies`).catch(() => null);
      return {
        name: profile.data.displayName || (profile.data.handle ? `@${profile.data.handle}` : null),
        followers: num(profile.data.followersCount),
        posts: num(profile.data.postsCount),
        recent: (feed?.data.feed ?? []).map(({ post }) => {
          const rkey = post?.uri?.split("/").pop();
          return { url: rkey && post?.author?.handle ? `https://bsky.app/profile/${post.author.handle}/post/${rkey}` : null, text: post?.record?.text ?? "", publishedAt: post?.record?.createdAt ?? null, likes: num(post?.likeCount), comments: num(post?.replyCount) };
        }),
      };
    }
    case "telegram": {
      const base = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}`;
      const chat = encodeURIComponent(env.TELEGRAM_CHAT_ID!);
      const [info, count] = await Promise.all([
        api<{ result?: { title?: string; username?: string } }>(`${base}/getChat?chat_id=${chat}`),
        api<{ result?: number }>(`${base}/getChatMemberCount?chat_id=${chat}`),
      ]);
      return { name: info.data.result?.title ?? null, followers: num(count.data.result), posts: null, recent: [] };
    }
    case "whatsapp":
      throw new SocialApiError("WhatsApp ne fournit pas de statistiques.");
  }
}

// ---------------------------------------------------------------------------
// Publication

type PublishResult = { id: string | null; url: string | null };

/** Visuel carré JPEG (Instagram n'accepte que le JPEG), stocké dans R2 et servi par le Worker. */
async function instagramImage(env: SocialEnv, article: SocialArticle) {
  const params = new URLSearchParams({ title: article.title, format: "square" });
  if (article.category) params.set("kicker", article.category);
  const source = await fetch(`${siteUrl(env)}/partage/image?${params}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!source.ok || !source.body) throw new SocialApiError(`Visuel carré indisponible (${source.status}).`);
  const jpeg = (await env.IMAGES!.input(source.body).transform({ width: 1080, height: 1080, fit: "cover" }).output({ format: "image/jpeg", quality: 88 })).response();
  const key = `social/instagram/${article.slug.replace(/[^a-z0-9-]/gi, "").slice(0, 120) || "article"}-${Date.now()}.jpg`;
  await env.MEDIA_BUCKET!.put(key, await jpeg.arrayBuffer(), { httpMetadata: { contentType: "image/jpeg" } });
  return `${env.MEDIA_PUBLIC_URL!.replace(/\/$/, "")}/${key}`;
}

/** Attend qu'un conteneur Instagram/Threads soit prêt avant de le publier. */
async function waitForContainer(base: string, id: string, token: string) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const status = await api<{ status_code?: string; status?: string }>(`${base}/${id}?fields=status_code,status&access_token=${encodeURIComponent(token)}`).catch(() => null);
    const code = status?.data.status_code ?? status?.data.status;
    if (!code || code === "FINISHED" || code === "PUBLISHED") return;
    if (code === "ERROR" || code === "EXPIRED") throw new SocialApiError(`Le réseau a refusé le contenu (${code}).`);
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
}

export async function publishTo(env: SocialEnv, platform: SocialPlatform, article: SocialArticle, accountUrl: string | null): Promise<PublishResult> {
  const base = siteUrl(env);
  const link = taggedArticleUrl(base, article.slug, platform);
  const text = captionFor(platform, article, link);

  switch (platform) {
    case "facebook": {
      const result = await api<{ id?: string }>(`${GRAPH}/${env.FACEBOOK_PAGE_ID}/feed`, form({ message: text, link, access_token: env.FACEBOOK_PAGE_TOKEN! }));
      const id = result.data.id ?? null;
      return { id, url: id ? `https://www.facebook.com/${id}` : null };
    }
    case "instagram": {
      const token = igToken(env);
      const imageUrl = await instagramImage(env, article);
      const container = await api<{ id?: string }>(`${GRAPH}/${env.INSTAGRAM_USER_ID}/media`, form({ image_url: imageUrl, caption: text, access_token: token }));
      if (!container.data.id) throw new SocialApiError("Instagram n'a pas créé la publication.");
      await waitForContainer(GRAPH, container.data.id, token);
      const published = await api<{ id?: string }>(`${GRAPH}/${env.INSTAGRAM_USER_ID}/media_publish`, form({ creation_id: container.data.id, access_token: token }));
      const id = published.data.id ?? null;
      const permalink = id ? await api<{ permalink?: string }>(`${GRAPH}/${id}?fields=permalink&access_token=${encodeURIComponent(token)}`).then((r) => r.data.permalink ?? null).catch(() => null) : null;
      return { id, url: permalink };
    }
    case "threads": {
      const token = env.THREADS_TOKEN!;
      const container = await api<{ id?: string }>(`${THREADS}/${env.THREADS_USER_ID}/threads`, form({ media_type: "TEXT", text, link_attachment: link, access_token: token }));
      if (!container.data.id) throw new SocialApiError("Threads n'a pas créé la publication.");
      await waitForContainer(THREADS, container.data.id, token);
      const published = await api<{ id?: string }>(`${THREADS}/${env.THREADS_USER_ID}/threads_publish`, form({ creation_id: container.data.id, access_token: token }));
      const id = published.data.id ?? null;
      const permalink = id ? await api<{ permalink?: string }>(`${THREADS}/${id}?fields=permalink&access_token=${encodeURIComponent(token)}`).then((r) => r.data.permalink ?? null).catch(() => null) : null;
      return { id, url: permalink };
    }
    case "x": {
      const url = "https://api.x.com/2/tweets";
      const result = await api<{ data?: { id?: string } }>(url, jsonBody({ text }, { Authorization: await oauth1Header("POST", url, xKeys(env)) }));
      const id = result.data.data?.id ?? null;
      return { id, url: id ? `https://x.com/i/web/status/${id}` : null };
    }
    case "linkedin": {
      const result = await api<unknown>("https://api.linkedin.com/rest/posts", jsonBody({
        author: `urn:li:organization:${env.LINKEDIN_ORG_ID}`,
        // Format « little text » de LinkedIn : les caractères réservés doivent être échappés.
        commentary: text.replace(/([\\|{}@[\]()<>#*_~])/g, "\\$1"),
        visibility: "PUBLIC",
        distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
        content: { article: { source: link, title: clipText(article.title, 200), description: clipText(article.excerpt, 250) } },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      }, linkedinHeaders(env)));
      const id = result.headers.get("x-restli-id");
      return { id, url: id ? `https://www.linkedin.com/feed/update/${id}` : null };
    }
    case "bluesky": {
      const handle = blueskyHandle(env, accountUrl);
      const session = await api<{ accessJwt?: string; did?: string }>("https://bsky.social/xrpc/com.atproto.server.createSession", jsonBody({ identifier: handle, password: env.BLUESKY_APP_PASSWORD }));
      if (!session.data.accessJwt || !session.data.did) throw new SocialApiError("Connexion Bluesky refusée.");
      const auth = { Authorization: `Bearer ${session.data.accessJwt}` };
      const external: Record<string, unknown> = { uri: link, title: clipText(article.title, 300), description: clipText(article.excerpt, 300) };
      if (article.imageUrl) {
        try {
          const image = await fetch(article.imageUrl, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
          const type = image.headers.get("content-type") ?? "";
          const bytes = image.ok && type.startsWith("image/") ? await image.arrayBuffer() : null;
          if (bytes && bytes.byteLength < 950_000) {
            const blob = await api<{ blob?: unknown }>("https://bsky.social/xrpc/com.atproto.repo.uploadBlob", { method: "POST", headers: { ...auth, "content-type": type }, body: bytes });
            if (blob.data.blob) external.thumb = blob.data.blob;
          }
        } catch {
          // Carte sans vignette plutôt qu'un échec.
        }
      }
      const record = await api<{ uri?: string }>("https://bsky.social/xrpc/com.atproto.repo.createRecord", jsonBody({
        repo: session.data.did,
        collection: "app.bsky.feed.post",
        record: { $type: "app.bsky.feed.post", text, createdAt: new Date().toISOString(), langs: ["fr"], embed: { $type: "app.bsky.embed.external", external } },
      }, auth));
      const rkey = record.data.uri?.split("/").pop() ?? null;
      return { id: record.data.uri ?? null, url: rkey ? `https://bsky.app/profile/${handle}/post/${rkey}` : null };
    }
    case "telegram": {
      const result = await api<{ result?: { message_id?: number; chat?: { username?: string } } }>(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, jsonBody({
        chat_id: env.TELEGRAM_CHAT_ID,
        text,
        parse_mode: "HTML",
        link_preview_options: { url: link, prefer_large_media: true },
      }));
      const id = result.data.result?.message_id ?? null;
      const username = result.data.result?.chat?.username;
      return { id: id === null ? null : String(id), url: id !== null && username ? `https://t.me/${username}/${id}` : null };
    }
    default:
      throw new SocialApiError(`${PLATFORMS[platform].label} ne permet pas la publication automatique.`);
  }
}

// ---------------------------------------------------------------------------
// Base de données

async function readAccounts(env: SocialEnv) {
  await ensureSocialSchema(env);
  const rows = (await env.DB.prepare("SELECT * FROM social_accounts").all<AccountRow>()).results ?? [];
  return new Map(rows.map((row) => [row.platform, row]));
}

function parseRecent(value: string | null): RecentPost[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function presentAccount(env: SocialEnv, platform: SocialPlatform, row: AccountRow | undefined) {
  const info = PLATFORMS[platform];
  const url = row?.url ?? null;
  return {
    platform,
    label: info.label,
    url,
    enabled: row ? row.enabled === 1 : true,
    autoPublish: row?.auto_publish === 1,
    autoPublishSince: row?.auto_publish_since ?? null,
    profileName: row?.profile_name ?? null,
    followers: row?.followers ?? null,
    postsCount: row?.posts_count ?? null,
    recentPosts: parseRecent(row?.recent_posts ?? null),
    statsError: row?.stats_error ?? null,
    statsUpdatedAt: row?.stats_updated_at ?? null,
    setup: info.setup,
    secrets: [...new Set([...(info.statsSecrets ?? []), ...(info.publishSecrets ?? [])])].filter((name) => /^[A-Z_]+$/.test(String(name)) && !["MEDIA_BUCKET", "MEDIA_PUBLIC_URL", "IMAGES"].includes(String(name))),
    ...capabilities(env, platform, url),
  };
}

async function upsertAccount(env: SocialEnv, platform: SocialPlatform, fields: Partial<Omit<AccountRow, "platform">>) {
  const now = new Date().toISOString();
  const existing = await env.DB.prepare("SELECT platform FROM social_accounts WHERE platform = ?").bind(platform).first();
  if (!existing) await env.DB.prepare("INSERT INTO social_accounts (platform, enabled, auto_publish, updated_at) VALUES (?, 1, 0, ?)").bind(platform, now).run();
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined);
  if (!entries.length) return;
  await env.DB.prepare(`UPDATE social_accounts SET ${entries.map(([key]) => `${key} = ?`).join(", ")}, updated_at = ? WHERE platform = ?`)
    .bind(...entries.map(([, value]) => value ?? null), now, platform)
    .run();
}

export async function refreshStats(env: SocialEnv, only?: SocialPlatform, force = false) {
  const accounts = await readAccounts(env);
  const results: Array<{ platform: SocialPlatform; ok: boolean; error?: string }> = [];
  for (const platform of PLATFORM_IDS) {
    if (only && platform !== only) continue;
    const row = accounts.get(platform);
    if (row && row.enabled !== 1) continue;
    const url = row?.url ?? null;
    if (!capabilities(env, platform, url).canStats) continue;
    if (!force && row?.stats_updated_at && Date.now() - Date.parse(row.stats_updated_at) < STATS_TTL_MS) continue;
    try {
      const stats = await fetchStats(env, platform, url);
      await upsertAccount(env, platform, {
        profile_name: stats.name ?? null,
        followers: stats.followers,
        posts_count: stats.posts,
        recent_posts: JSON.stringify(stats.recent.slice(0, 5).map((post) => ({ ...post, text: clipText(post.text, 280) }))),
        stats_error: null,
        stats_updated_at: new Date().toISOString(),
      });
      results.push({ platform, ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await upsertAccount(env, platform, { stats_error: message.slice(0, 500), stats_updated_at: new Date().toISOString() });
      results.push({ platform, ok: false, error: message });
    }
  }
  return results;
}

function mapArticle(row: { slug: string; title: string; excerpt: string | null; category: string | null; image_url: string | null; tags: string | null; published_at: string | null }): SocialArticle {
  let tags: string[] = [];
  try {
    const parsed = row.tags ? JSON.parse(row.tags) : [];
    if (Array.isArray(parsed)) tags = parsed.filter((tag): tag is string => typeof tag === "string");
  } catch {
    tags = (row.tags ?? "").split(",").map((tag) => tag.trim()).filter(Boolean);
  }
  return { slug: row.slug, title: row.title, excerpt: row.excerpt ?? "", category: row.category, imageUrl: row.image_url, tags, publishedAt: row.published_at };
}

/** Articles publiés (rédaction manuelle et automatique), les plus récents d'abord. */
export async function recentPublishedArticles(env: SocialEnv, sinceIso: string | null, limit = 20): Promise<SocialArticle[]> {
  const since = sinceIso ?? "1970-01-01";
  const queries = [
    env.DB.prepare(`SELECT slug, title, excerpt, category, image_url, tags_json AS tags, published_at FROM articles WHERE status = 'published' AND slug IS NOT NULL AND published_at >= ? ORDER BY published_at DESC LIMIT ?`).bind(since, limit),
    env.DB.prepare(`SELECT slug, title, excerpt, category, image_url, tags, published_at FROM article_drafts WHERE status = 'published' AND slug IS NOT NULL AND published_at >= ? ORDER BY published_at DESC LIMIT ?`).bind(since, limit),
  ];
  const bySlug = new Map<string, SocialArticle>();
  for (const query of queries) {
    const rows = (await query.all<Parameters<typeof mapArticle>[0]>().catch(() => ({ results: [] as Parameters<typeof mapArticle>[0][] }))).results ?? [];
    for (const row of rows) if (row.slug && row.title && !bySlug.has(row.slug)) bySlug.set(row.slug, mapArticle(row));
  }
  return [...bySlug.values()].sort((a, b) => Date.parse(b.publishedAt ?? "") - Date.parse(a.publishedAt ?? "")).slice(0, limit);
}

async function findArticle(env: SocialEnv, slug: string) {
  for (const sql of [
    "SELECT slug, title, excerpt, category, image_url, tags_json AS tags, published_at FROM articles WHERE slug = ? AND status = 'published' LIMIT 1",
    "SELECT slug, title, excerpt, category, image_url, tags, published_at FROM article_drafts WHERE slug = ? AND status = 'published' LIMIT 1",
  ]) {
    const row = await env.DB.prepare(sql).bind(slug).first<Parameters<typeof mapArticle>[0]>().catch(() => null);
    if (row) return mapArticle(row);
  }
  return null;
}

/** Réserve la publication (une seule par article et par réseau). Renvoie false si déjà faite ou en cours. */
async function claimPost(env: SocialEnv, article: SocialArticle, platform: SocialPlatform, trigger: "auto" | "manual", force: boolean) {
  const now = new Date().toISOString();
  const stale = new Date(Date.now() - 30 * 60_000).toISOString();
  const id = crypto.randomUUID();
  const result = await env.DB.prepare(`
    INSERT INTO social_posts (id, article_slug, article_title, platform, status, attempts, trigger, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'pending', 1, ?, ?, ?)
    ON CONFLICT(article_slug, platform) DO UPDATE SET
      status = 'pending', attempts = social_posts.attempts + 1, trigger = excluded.trigger, error = NULL, updated_at = excluded.updated_at
    WHERE (social_posts.status = 'failed' AND (? = 1 OR social_posts.attempts < ?))
       OR (social_posts.status = 'pending' AND social_posts.updated_at < ?)
       OR (social_posts.status = 'sent' AND ? = 1)
  `).bind(id, article.slug, clipText(article.title, 300), platform, trigger, now, now, force ? 1 : 0, MAX_ATTEMPTS, stale, force ? 1 : 0).run();
  return (result.meta?.changes ?? 0) > 0;
}

async function finishPost(env: SocialEnv, slug: string, platform: SocialPlatform, outcome: { ok: true; result: PublishResult } | { ok: false; error: string }) {
  await env.DB.prepare("UPDATE social_posts SET status = ?, external_id = ?, external_url = ?, error = ?, updated_at = ? WHERE article_slug = ? AND platform = ?")
    .bind(outcome.ok ? "sent" : "failed", outcome.ok ? outcome.result.id : null, outcome.ok ? outcome.result.url : null, outcome.ok ? null : outcome.error.slice(0, 500), new Date().toISOString(), slug, platform)
    .run();
}

async function publishOne(env: SocialEnv, article: SocialArticle, platform: SocialPlatform, accountUrl: string | null, trigger: "auto" | "manual", force = false) {
  if (!(await claimPost(env, article, platform, trigger, force))) return { platform, ok: false, skipped: true, error: "Déjà publié ou en cours." };
  try {
    const result = await publishTo(env, platform, article, accountUrl);
    await finishPost(env, article.slug, platform, { ok: true, result });
    await logAgent(env, "social", "success", `Publié sur ${PLATFORMS[platform].label}`, result.url, article.slug);
    return { platform, ok: true, url: result.url };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishPost(env, article.slug, platform, { ok: false, error: message });
    await logAgent(env, "social", "error", `Échec de publication sur ${PLATFORMS[platform].label}`, message, article.slug);
    return { platform, ok: false, error: message };
  }
}

/** L'article est-il réellement en ligne ? (évite de partager une page introuvable) */
async function isLive(env: SocialEnv, slug: string) {
  try {
    const response = await fetch(`${siteUrl(env)}/articles/${encodeURIComponent(slug)}`, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(10_000), headers: { "user-agent": "BoboNewsSocialBot/1.0" } });
    return response.ok;
  } catch {
    return false;
  }
}

/** Tâche planifiée : statistiques (toutes les 6 h) puis publication des nouveaux articles. */
export async function runSocialAutomation(env: SocialEnv) {
  try {
    await refreshStats(env);
    const accounts = await readAccounts(env);
    const targets = PLATFORM_IDS.filter((platform) => {
      const row = accounts.get(platform);
      return row && row.enabled === 1 && row.auto_publish === 1 && capabilities(env, platform, row.url).canPublish;
    });
    if (!targets.length) return { published: 0 };
    const windowStart = new Date(Date.now() - AUTO_WINDOW_MS).toISOString();
    const articles = await recentPublishedArticles(env, windowStart, 10);
    if (!articles.length) return { published: 0 };
    const done = new Set(
      ((await env.DB.prepare(`SELECT article_slug, platform FROM social_posts WHERE status = 'sent' OR (status = 'failed' AND attempts >= ?) OR (status = 'pending' AND updated_at >= ?)`)
        .bind(MAX_ATTEMPTS, new Date(Date.now() - 30 * 60_000).toISOString())
        .all<{ article_slug: string; platform: string }>()).results ?? []).map((row) => `${row.article_slug}|${row.platform}`),
    );
    const live = new Map<string, boolean>();
    let published = 0;
    for (const platform of targets) {
      const row = accounts.get(platform)!;
      const since = row.auto_publish_since ? Date.parse(row.auto_publish_since) : 0;
      let count = 0;
      // Du plus ancien au plus récent, pour garder l'ordre de parution.
      for (const article of [...articles].reverse()) {
        if (count >= MAX_AUTO_PER_PLATFORM) break;
        if (done.has(`${article.slug}|${platform}`)) continue;
        if (article.publishedAt && Date.parse(article.publishedAt) < since) continue;
        if (!live.has(article.slug)) live.set(article.slug, await isLive(env, article.slug));
        if (!live.get(article.slug)) continue;
        const result = await publishOne(env, article, platform, row.url, "auto");
        if (!("skipped" in result)) count += 1;
        if (result.ok) published += 1;
      }
    }
    return { published };
  } catch (error) {
    console.error(JSON.stringify({ stage: "social", event: "automation_failed", error: error instanceof Error ? error.message : String(error) }));
    return { published: 0, error: error instanceof Error ? error.message : String(error) };
  }
}

// ---------------------------------------------------------------------------
// Routes HTTP

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

function isAdmin(context: Context) {
  const secret = context.env.ADMIN_SECRET;
  return Boolean(secret && context.request.headers.get("Authorization") === `Bearer ${secret}`);
}

function isPlatform(value: unknown): value is SocialPlatform {
  return typeof value === "string" && value in PLATFORMS;
}

/** GET /social/accounts : comptes affichés sur le site (public). */
export async function publicSocialAccountsHandler(context: Context) {
  const accounts = await readAccounts(context.env);
  const list = PLATFORM_IDS.flatMap((platform) => {
    const row = accounts.get(platform);
    if (!row || row.enabled !== 1 || !isValidAccountUrl(platform, row.url)) return [];
    return [{ platform, label: PLATFORMS[platform].label, url: row.url, followers: row.followers }];
  });
  return Response.json({ accounts: list, configured: [...accounts.keys()] }, { headers: { "cache-control": "public, max-age=300" } });
}

/** GET /admin/social : comptes, connexions, derniers envois et articles à publier. */
export async function adminSocialHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  const accounts = await readAccounts(context.env);
  const posts = (await context.env.DB.prepare("SELECT id, article_slug, article_title, platform, status, attempts, trigger, external_url, error, created_at, updated_at FROM social_posts ORDER BY updated_at DESC LIMIT 60").all<PostRow>()).results ?? [];
  const articles = await recentPublishedArticles(context.env, null, 20);
  return json({
    ok: true,
    accounts: PLATFORM_IDS.map((platform) => presentAccount(context.env, platform, accounts.get(platform))),
    posts: posts.map((post) => ({ id: post.id, slug: post.article_slug, title: post.article_title, platform: post.platform, status: post.status, attempts: post.attempts, trigger: post.trigger, url: post.external_url, error: post.error, createdAt: post.created_at, updatedAt: post.updated_at })),
    articles: articles.map((article) => ({ slug: article.slug, title: article.title, publishedAt: article.publishedAt })),
  });
}

/** PUT /admin/social/accounts/:platform : adresse, affichage et publication automatique. */
export async function adminSaveSocialAccountHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  const platform = context.params.platform;
  if (!isPlatform(platform)) return json({ ok: false, error: "Réseau inconnu." }, 404);
  const body = (await context.request.json().catch(() => null)) as { url?: unknown; enabled?: unknown; autoPublish?: unknown } | null;
  if (!body || typeof body !== "object") return json({ ok: false, error: "Requête invalide." }, 400);
  await ensureSocialSchema(context.env);
  const current = (await readAccounts(context.env)).get(platform);
  const fields: Partial<Omit<AccountRow, "platform">> = {};

  if (body.url !== undefined) {
    const value = typeof body.url === "string" ? body.url.trim() : "";
    if (value && !isValidAccountUrl(platform, value)) {
      return json({ ok: false, error: `Adresse ${PLATFORMS[platform].label} invalide : collez l'adresse https complète du profil, par exemple ${PLATFORMS[platform].example}.` }, 400);
    }
    fields.url = value || null;
    if (value !== (current?.url ?? "")) {
      // Nouveau compte : les anciennes statistiques ne valent plus.
      Object.assign(fields, { profile_name: null, followers: null, posts_count: null, recent_posts: null, stats_error: null, stats_updated_at: null });
    }
  }
  if (body.enabled !== undefined) fields.enabled = body.enabled ? 1 : 0;
  if (body.autoPublish !== undefined) {
    const wanted = Boolean(body.autoPublish);
    if (wanted && !capabilities(context.env, platform, fields.url ?? current?.url ?? null).canPublish) {
      return json({ ok: false, error: `${PLATFORMS[platform].label} n'est pas connecté : la publication automatique est impossible pour l'instant.` }, 400);
    }
    fields.auto_publish = wanted ? 1 : 0;
    // Seuls les articles parus après l'activation sont publiés (pas de rattrapage massif).
    if (wanted && current?.auto_publish !== 1) fields.auto_publish_since = new Date().toISOString();
  }
  await upsertAccount(context.env, platform, fields);
  const row = (await readAccounts(context.env)).get(platform);
  return json({ ok: true, account: presentAccount(context.env, platform, row) });
}

/** POST /admin/social/refresh : relit les statistiques maintenant. */
export async function adminRefreshSocialHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  const body = (await context.request.json().catch(() => ({}))) as { platform?: unknown };
  const only = isPlatform(body?.platform) ? body.platform : undefined;
  const results = await refreshStats(context.env, only, true);
  return json({ ok: true, results });
}

/** POST /admin/social/publish : publie un article maintenant sur les réseaux choisis. */
export async function adminPublishSocialHandler(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  const body = (await context.request.json().catch(() => null)) as { slug?: unknown; platforms?: unknown; force?: unknown } | null;
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  if (!slug) return json({ ok: false, error: "Article manquant." }, 400);
  const article = await findArticle(context.env, slug);
  if (!article) return json({ ok: false, error: "Article introuvable ou non publié." }, 404);
  const accounts = await readAccounts(context.env);
  const requested = Array.isArray(body?.platforms) ? body.platforms.filter(isPlatform) : [];
  if (!requested.length) return json({ ok: false, error: "Choisissez au moins un réseau." }, 400);
  const results = [];
  for (const platform of requested) {
    const url = accounts.get(platform)?.url ?? null;
    if (!capabilities(context.env, platform, url).canPublish) {
      results.push({ platform, ok: false, error: `${PLATFORMS[platform].label} n'est pas connecté.` });
      continue;
    }
    results.push(await publishOne(context.env, article, platform, url, "manual", Boolean(body?.force)));
  }
  return json({ ok: results.some((result) => result.ok), results });
}
