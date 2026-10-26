/**
 * Épisodes de podcast gérés depuis l'administration (table D1
 * `podcast_episodes`, fichiers audio et couvertures dans R2).
 *
 * - Lecture publique : seuls les épisodes publiés dont la date est passée.
 * - Écriture : réservée au jeton administrateur (ADMIN_SECRET).
 * - Envoi de fichiers : le navigateur de l'administrateur envoie directement
 *   au Worker avec un jeton signé de courte durée (le site Vercel limite la
 *   taille des requêtes), après contrôle du type réel du fichier.
 */

export type PodcastEnv = {
  DB: D1Database;
  MEDIA_BUCKET?: R2Bucket;
  MEDIA_PUBLIC_URL?: string;
  ADMIN_SECRET?: string;
};

type Context = { request: Request; env: PodcastEnv; url: URL; params: Record<string, string> };

export type PodcastMediaKind = "audio" | "video" | "youtube" | "spotify" | "soundcloud" | "apple" | "deezer" | "link";
export type PodcastStatus = "draft" | "published";

export type PodcastEpisodeRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  cover_url: string | null;
  category: string | null;
  media_kind: PodcastMediaKind;
  media_url: string | null;
  embed_url: string | null;
  published_at: string | null;
  duration_seconds: number | null;
  status: PodcastStatus;
  sort_order: number;
  seo_title: string | null;
  seo_description: string | null;
  seo_image_url: string | null;
  play_count: number;
  created_at: string;
  updated_at: string;
};

const KINDS = new Set<PodcastMediaKind>(["audio", "video", "youtube", "spotify", "soundcloud", "apple", "deezer", "link"]);
const UPLOAD_TOKEN_TTL_MS = 15 * 60 * 1000;
export const PODCAST_AUDIO_MAX_BYTES = 95 * 1024 * 1024;
export const PODCAST_IMAGE_MAX_BYTES = 8 * 1024 * 1024;

const AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/webm": "webm",
  "video/mp4": "mp4",
};
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

let schemaPromise: Promise<void> | null = null;

export function ensurePodcastSchema(env: PodcastEnv) {
  schemaPromise ??= (async () => {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS podcast_episodes (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        cover_url TEXT,
        category TEXT,
        media_kind TEXT NOT NULL DEFAULT 'link',
        media_url TEXT,
        embed_url TEXT,
        published_at TEXT,
        duration_seconds INTEGER,
        status TEXT NOT NULL DEFAULT 'draft',
        sort_order INTEGER NOT NULL DEFAULT 0,
        seo_title TEXT,
        seo_description TEXT,
        seo_image_url TEXT,
        play_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `).run();
    await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_podcast_episodes_public ON podcast_episodes(status, sort_order, published_at)").run();
  })().catch((error) => {
    schemaPromise = null;
    throw error;
  });
  return schemaPromise;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}

function isAdmin(context: Context) {
  const secret = context.env.ADMIN_SECRET;
  return Boolean(secret && context.request.headers.get("Authorization") === `Bearer ${secret}`);
}

// ─── Lecteur : URL d'intégration à partir d'un lien externe ──────────────────

/** Déduit le type de média et l'URL d'intégration sûre d'un lien (YouTube, Spotify…). */
export function resolvePodcastMedia(rawUrl: string | null | undefined): { kind: PodcastMediaKind; mediaUrl: string; embedUrl: string | null } | null {
  if (!rawUrl) return null;
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const mediaUrl = url.toString();
  const segments = url.pathname.split("/").filter(Boolean);

  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com") {
    const id = host === "youtu.be"
      ? segments[0]
      : url.searchParams.get("v") ?? (["shorts", "embed", "live", "v"].includes(segments[0] ?? "") ? segments[1] : undefined);
    if (id && /^[\w-]{6,20}$/.test(id)) return { kind: "youtube", mediaUrl, embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1` };
    return { kind: "link", mediaUrl, embedUrl: null };
  }
  if (host === "open.spotify.com") {
    const parts = segments[0]?.startsWith("intl-") ? segments.slice(1) : segments;
    const [type, id] = parts;
    if (type && id && ["episode", "show", "track", "playlist", "album"].includes(type) && /^[A-Za-z0-9]{10,40}$/.test(id)) {
      return { kind: "spotify", mediaUrl, embedUrl: `https://open.spotify.com/embed/${type}/${id}` };
    }
    return { kind: "link", mediaUrl, embedUrl: null };
  }
  if (host === "soundcloud.com" && segments.length >= 1) {
    return { kind: "soundcloud", mediaUrl, embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://soundcloud.com${url.pathname}`)}&color=%231d4ed8&visual=true` };
  }
  if (host === "podcasts.apple.com" && segments.length >= 2) {
    return { kind: "apple", mediaUrl, embedUrl: `https://embed.podcasts.apple.com${url.pathname}${url.search}` };
  }
  if (host === "deezer.com") {
    const parts = /^[a-z]{2}$/.test(segments[0] ?? "") ? segments.slice(1) : segments;
    const [type, id] = parts;
    if (type && id && ["episode", "show", "track", "album", "playlist"].includes(type) && /^\d{1,20}$/.test(id)) {
      return { kind: "deezer", mediaUrl, embedUrl: `https://widget.deezer.com/widget/auto/${type}/${id}` };
    }
    return { kind: "link", mediaUrl, embedUrl: null };
  }
  if (/\.(mp3|m4a|aac|ogg|oga|wav|opus)$/i.test(url.pathname)) return { kind: "audio", mediaUrl, embedUrl: null };
  if (/\.(mp4|webm|mov)$/i.test(url.pathname)) return { kind: "video", mediaUrl, embedUrl: null };
  return { kind: "link", mediaUrl, embedUrl: null };
}

// ─── Validation des saisies ─────────────────────────────────────────────────

function text(value: unknown, max: number) {
  if (typeof value !== "string") return undefined;
  const result = value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim();
  return result.slice(0, max);
}

function line(value: unknown, max: number) {
  const result = text(value, max * 2);
  return result === undefined ? undefined : result.replace(/\s+/g, " ").slice(0, max);
}

/** URL https, ou chemin du stockage du Worker (« /media/… »). */
function mediaUrl(value: unknown, env: PodcastEnv) {
  const raw = line(value, 600);
  if (!raw) return raw === "" ? null : undefined;
  const own = env.MEDIA_PUBLIC_URL?.replace(/\/$/, "");
  if (own && raw.startsWith(`${own}/`) && !raw.includes("..")) return raw;
  if (raw.startsWith("/media/") && !raw.includes("..")) {
    const base = env.MEDIA_PUBLIC_URL?.replace(/\/media\/?$/, "").replace(/\/$/, "");
    return base ? `${base}${raw}` : raw;
  }
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function podcastSlugify(title: string) {
  const base = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 80)
    .replace(/-+$/, "");
  return base || "episode";
}

function isoDate(value: unknown) {
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

type EpisodeInput = Partial<Omit<PodcastEpisodeRow, "id" | "created_at" | "updated_at" | "play_count">>;

/** Normalise le corps d'une requête d'écriture. Renvoie les erreurs lisibles. */
export function parseEpisodeInput(body: Record<string, unknown>, env: PodcastEnv, partial: boolean): { input: EpisodeInput; errors: string[] } {
  const errors: string[] = [];
  const input: EpisodeInput = {};
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);

  if (has("title") || !partial) {
    const title = line(body.title, 200);
    if (!title) errors.push("Le titre est obligatoire.");
    else input.title = title;
  }
  if (has("slug")) {
    const slug = line(body.slug, 90);
    if (slug) input.slug = podcastSlugify(slug);
  }
  if (has("description")) input.description = text(body.description, 5000) ?? "";
  if (has("category")) input.category = line(body.category, 60) || null;
  if (has("coverUrl")) {
    const value = mediaUrl(body.coverUrl, env);
    if (value === null && body.coverUrl) errors.push("Image de couverture : adresse https invalide.");
    input.cover_url = value ?? null;
  }
  if (has("seoImageUrl")) {
    const value = mediaUrl(body.seoImageUrl, env);
    if (value === null && body.seoImageUrl) errors.push("Image de partage : adresse https invalide.");
    input.seo_image_url = value ?? null;
  }
  if (has("mediaUrl")) {
    const value = mediaUrl(body.mediaUrl, env);
    if (value === null && body.mediaUrl) errors.push("Média : adresse https invalide.");
    // Fichier du stockage du Worker : lu directement (audio ou vidéo selon l'extension).
    const own = env.MEDIA_PUBLIC_URL?.replace(/\/$/, "");
    const stored = value && own && value.startsWith(`${own}/`)
      ? { kind: (/\.(mp4|webm|mov)$/i.test(value) ? "video" : "audio") as PodcastMediaKind, mediaUrl: value, embedUrl: null }
      : null;
    const resolved = value ? stored ?? resolvePodcastMedia(value) : null;
    input.media_url = resolved?.mediaUrl ?? null;
    input.embed_url = resolved?.embedUrl ?? null;
    input.media_kind = resolved?.kind ?? "link";
    // Fichier envoyé dans le stockage : le type déclaré à l'envoi fait foi.
    if (resolved && has("mediaKind") && KINDS.has(body.mediaKind as PodcastMediaKind) && (body.mediaKind === "audio" || body.mediaKind === "video") && resolved.kind === "link") {
      input.media_kind = body.mediaKind as PodcastMediaKind;
    }
  }
  if (has("publishedAt")) {
    const value = isoDate(body.publishedAt);
    if (value === undefined) errors.push("Date de publication invalide.");
    else input.published_at = value;
  }
  if (has("durationSeconds")) {
    const value = body.durationSeconds === null || body.durationSeconds === "" ? null : Number(body.durationSeconds);
    if (value !== null && (!Number.isInteger(value) || value < 0 || value > 86_400)) errors.push("Durée invalide (en secondes, 24 h maximum).");
    else input.duration_seconds = value;
  }
  if (has("status")) {
    if (body.status !== "draft" && body.status !== "published") errors.push("Statut inconnu.");
    else input.status = body.status;
  }
  if (has("seoTitle")) input.seo_title = line(body.seoTitle, 110) || null;
  if (has("seoDescription")) input.seo_description = line(body.seoDescription, 300) || null;
  if (input.status === "published" && has("mediaUrl") && !input.media_url) errors.push("Un épisode publié doit avoir un fichier audio ou un lien.");
  return { input, errors };
}

// ─── Lecture ────────────────────────────────────────────────────────────────

const PUBLIC_ORDER = "ORDER BY sort_order ASC, COALESCE(published_at, created_at) DESC";

function publicEpisode(row: PodcastEpisodeRow) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    coverUrl: row.cover_url,
    category: row.category,
    mediaKind: row.media_kind,
    mediaUrl: row.media_url,
    embedUrl: row.embed_url,
    publishedAt: row.published_at,
    durationSeconds: row.duration_seconds,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    seoImageUrl: row.seo_image_url,
    updatedAt: row.updated_at,
  };
}

function adminEpisode(row: PodcastEpisodeRow) {
  return { ...publicEpisode(row), status: row.status, sortOrder: row.sort_order, playCount: row.play_count, createdAt: row.created_at };
}

export async function listPublicPodcastEpisodes(context: Context) {
  await ensurePodcastSchema(context.env);
  const limit = Math.min(100, Math.max(1, Number(context.url.searchParams.get("limit")) || 50));
  const { results } = await context.env.DB.prepare(
    `SELECT * FROM podcast_episodes WHERE status = 'published' AND (published_at IS NULL OR published_at <= ?) ${PUBLIC_ORDER} LIMIT ?`,
  ).bind(new Date().toISOString(), limit).all<PodcastEpisodeRow>();
  return json({ ok: true, episodes: (results ?? []).map(publicEpisode) });
}

export async function getPublicPodcastEpisode(context: Context) {
  await ensurePodcastSchema(context.env);
  const row = await context.env.DB.prepare(
    "SELECT * FROM podcast_episodes WHERE slug = ? AND status = 'published' AND (published_at IS NULL OR published_at <= ?)",
  ).bind(context.params.slug, new Date().toISOString()).first<PodcastEpisodeRow>();
  return row ? json({ ok: true, episode: publicEpisode(row) }) : json({ ok: false, error: "Épisode introuvable." }, 404);
}

/** Compte une écoute (lancement du lecteur). Public : un simple compteur, sans donnée personnelle. */
export async function recordPodcastPlay(context: Context) {
  await ensurePodcastSchema(context.env);
  const result = await context.env.DB.prepare("UPDATE podcast_episodes SET play_count = play_count + 1 WHERE slug = ? AND status = 'published'")
    .bind(context.params.slug).run();
  return json({ ok: Boolean(result.meta.changes) }, result.meta.changes ? 200 : 404);
}

// ─── Administration ─────────────────────────────────────────────────────────

export async function adminListPodcastEpisodes(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensurePodcastSchema(context.env);
  const { results } = await context.env.DB.prepare(`SELECT * FROM podcast_episodes ${PUBLIC_ORDER}`).all<PodcastEpisodeRow>();
  return json({ ok: true, episodes: (results ?? []).map(adminEpisode) });
}

export async function adminGetPodcastEpisode(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensurePodcastSchema(context.env);
  const row = await getById(context.env, context.params.id);
  return row ? json({ ok: true, episode: adminEpisode(row) }) : json({ ok: false, error: "Épisode introuvable." }, 404);
}

async function getById(env: PodcastEnv, id: string) {
  return env.DB.prepare("SELECT * FROM podcast_episodes WHERE id = ?").bind(id).first<PodcastEpisodeRow>();
}

async function uniqueSlug(env: PodcastEnv, wanted: string, exceptId?: string) {
  let slug = wanted;
  for (let attempt = 2; attempt < 50; attempt++) {
    const taken = await env.DB.prepare("SELECT id FROM podcast_episodes WHERE slug = ?").bind(slug).first<{ id: string }>();
    if (!taken || taken.id === exceptId) return slug;
    slug = `${wanted}-${attempt}`;
  }
  return `${wanted}-${crypto.randomUUID().slice(0, 6)}`;
}

async function readBody(request: Request) {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const COLUMNS = ["slug", "title", "description", "cover_url", "category", "media_kind", "media_url", "embed_url", "published_at", "duration_seconds", "status", "seo_title", "seo_description", "seo_image_url"] as const;

export async function adminCreatePodcastEpisode(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensurePodcastSchema(context.env);
  const body = await readBody(context.request);
  if (!body) return json({ ok: false, error: "Requête invalide." }, 400);
  const { input, errors } = parseEpisodeInput(body, context.env, false);
  if (errors.length) return json({ ok: false, error: errors.join(" ") }, 422);

  const now = new Date().toISOString();
  const status = input.status ?? "draft";
  const row: PodcastEpisodeRow = {
    id: crypto.randomUUID(),
    slug: await uniqueSlug(context.env, input.slug || podcastSlugify(input.title!)),
    title: input.title!,
    description: input.description ?? "",
    cover_url: input.cover_url ?? null,
    category: input.category ?? null,
    media_kind: input.media_kind ?? "link",
    media_url: input.media_url ?? null,
    embed_url: input.embed_url ?? null,
    // Publié sans date : la publication prend la date du jour.
    published_at: input.published_at ?? (status === "published" ? now : null),
    duration_seconds: input.duration_seconds ?? null,
    status,
    // Un nouvel épisode passe en tête de liste.
    sort_order: ((await context.env.DB.prepare("SELECT MIN(sort_order) AS value FROM podcast_episodes").first<{ value: number | null }>())?.value ?? 1) - 1,
    seo_title: input.seo_title ?? null,
    seo_description: input.seo_description ?? null,
    seo_image_url: input.seo_image_url ?? null,
    play_count: 0,
    created_at: now,
    updated_at: now,
  };
  if (row.status === "published" && !row.media_url) return json({ ok: false, error: "Un épisode publié doit avoir un fichier audio ou un lien." }, 422);

  await context.env.DB.prepare(
    `INSERT INTO podcast_episodes (id, ${COLUMNS.join(", ")}, sort_order, play_count, created_at, updated_at) VALUES (?, ${COLUMNS.map(() => "?").join(", ")}, ?, 0, ?, ?)`,
  ).bind(row.id, ...COLUMNS.map((column) => row[column]), row.sort_order, row.created_at, row.updated_at).run();
  return json({ ok: true, episode: adminEpisode(row) }, 201);
}

export async function adminUpdatePodcastEpisode(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensurePodcastSchema(context.env);
  const existing = await getById(context.env, context.params.id);
  if (!existing) return json({ ok: false, error: "Épisode introuvable." }, 404);
  const body = await readBody(context.request);
  if (!body) return json({ ok: false, error: "Requête invalide." }, 400);
  const { input, errors } = parseEpisodeInput(body, context.env, true);
  if (errors.length) return json({ ok: false, error: errors.join(" ") }, 422);

  const next: PodcastEpisodeRow = { ...existing, ...input, updated_at: new Date().toISOString() } as PodcastEpisodeRow;
  if (input.slug && input.slug !== existing.slug) next.slug = await uniqueSlug(context.env, input.slug, existing.id);
  if (next.status === "published" && !next.media_url) return json({ ok: false, error: "Un épisode publié doit avoir un fichier audio ou un lien." }, 422);
  if (next.status === "published" && !next.published_at) next.published_at = next.updated_at;

  await context.env.DB.prepare(`UPDATE podcast_episodes SET ${COLUMNS.map((column) => `${column} = ?`).join(", ")}, updated_at = ? WHERE id = ?`)
    .bind(...COLUMNS.map((column) => next[column]), next.updated_at, existing.id).run();
  return json({ ok: true, episode: adminEpisode(next), previousSlug: existing.slug });
}

export async function adminDeletePodcastEpisode(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensurePodcastSchema(context.env);
  const existing = await getById(context.env, context.params.id);
  if (!existing) return json({ ok: false, error: "Épisode introuvable." }, 404);
  await context.env.DB.prepare("DELETE FROM podcast_episodes WHERE id = ?").bind(existing.id).run();
  // Fichiers envoyés pour cet épisode : supprimés du stockage s'ils ne servent plus ailleurs.
  const keys = [existing.media_url, existing.cover_url, existing.seo_image_url].map((value) => ownedKey(context.env, value)).filter((key): key is string => Boolean(key));
  for (const key of new Set(keys)) {
    const url = `${context.env.MEDIA_PUBLIC_URL?.replace(/\/$/, "")}/${key}`;
    const stillUsed = await context.env.DB.prepare("SELECT 1 FROM podcast_episodes WHERE media_url = ? OR cover_url = ? OR seo_image_url = ? LIMIT 1").bind(url, url, url).first();
    if (!stillUsed) await context.env.MEDIA_BUCKET?.delete(key);
  }
  return json({ ok: true, slug: existing.slug });
}

function ownedKey(env: PodcastEnv, value: string | null) {
  const base = env.MEDIA_PUBLIC_URL?.replace(/\/$/, "");
  if (!value || !base || !value.startsWith(`${base}/podcasts/`)) return null;
  const key = value.slice(base.length + 1);
  return key.includes("..") ? null : key;
}

export async function adminReorderPodcastEpisodes(context: Context) {
  if (!isAdmin(context)) return json({ ok: false, error: "Unauthorized" }, 401);
  await ensurePodcastSchema(context.env);
  const body = await readBody(context.request);
  const ids = Array.isArray(body?.ids) ? body.ids.filter((id): id is string => typeof id === "string").slice(0, 500) : [];
  if (!ids.length) return json({ ok: false, error: "Ordre manquant." }, 400);
  await context.env.DB.batch(ids.map((id, index) => context.env.DB.prepare("UPDATE podcast_episodes SET sort_order = ? WHERE id = ?").bind(index, id)));
  return json({ ok: true });
}

// ─── Envoi de fichiers (jeton signé) ────────────────────────────────────────

function base64Url(bytes: ArrayBuffer) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sign(secret: string, payload: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64Url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

/** Jeton « podcast.<audio|image>.<expiration>~signature », signé avec ADMIN_SECRET. */
export async function createPodcastUploadToken(secret: string, kind: "audio" | "image", now = Date.now()) {
  const payload = `podcast.${kind}.${now + UPLOAD_TOKEN_TTL_MS}`;
  return `${payload}~${await sign(secret, payload)}`;
}

export async function verifyPodcastUploadToken(secret: string | undefined, token: string, now = Date.now()) {
  const [payload, signature] = token.split("~");
  if (!payload || !signature || !secret?.trim()) return null;
  if (!constantTimeEqual(await sign(secret.trim(), payload), signature)) return null;
  const [scope, kind, expires] = payload.split(".");
  if (scope !== "podcast" || (kind !== "audio" && kind !== "image") || !(Number(expires) > now)) return null;
  return { kind } as { kind: "audio" | "image" };
}

/** Le contenu correspond-il vraiment au type annoncé ? (signatures de fichiers) */
export function sniffMatches(type: string, bytes: Uint8Array) {
  const at = (offset: number, ...values: number[]) => values.every((value, index) => bytes[offset + index] === value);
  const ascii = (offset: number, value: string) => [...value].every((char, index) => bytes[offset + index] === char.charCodeAt(0));
  switch (type) {
    case "image/jpeg": return at(0, 0xff, 0xd8, 0xff);
    case "image/png": return at(0, 0x89, 0x50, 0x4e, 0x47);
    case "image/webp": return ascii(0, "RIFF") && ascii(8, "WEBP");
    case "audio/mpeg":
    case "audio/mp3": return ascii(0, "ID3") || (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0);
    case "audio/aac": return bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xf0) === 0xf0;
    case "audio/mp4":
    case "audio/x-m4a":
    case "video/mp4": return ascii(4, "ftyp");
    case "audio/ogg": return ascii(0, "OggS");
    case "audio/wav":
    case "audio/x-wav": return ascii(0, "RIFF") && ascii(8, "WAVE");
    case "audio/webm": return at(0, 0x1a, 0x45, 0xdf, 0xa3);
    default: return false;
  }
}

export async function uploadPodcastMedia(context: Context) {
  const grant = await verifyPodcastUploadToken(context.env.ADMIN_SECRET, context.url.searchParams.get("token") ?? "");
  if (!grant) return json({ ok: false, error: "Autorisation d'envoi invalide ou expirée." }, 401);
  if (!context.env.MEDIA_BUCKET || !context.env.MEDIA_PUBLIC_URL) return json({ ok: false, error: "Stockage indisponible." }, 503);

  const type = (context.request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const extension = grant.kind === "image" ? IMAGE_TYPES[type] : AUDIO_TYPES[type];
  if (!extension) {
    return json({ ok: false, error: grant.kind === "image" ? "Format accepté : JPEG, PNG ou WebP." : "Format accepté : MP3, M4A, AAC, OGG, WAV, WebM ou MP4." }, 415);
  }
  const max = grant.kind === "image" ? PODCAST_IMAGE_MAX_BYTES : PODCAST_AUDIO_MAX_BYTES;
  if (Number(context.request.headers.get("content-length") ?? 0) > max) return json({ ok: false, error: `Fichier trop lourd (${Math.round(max / 1024 / 1024)} Mo maximum).` }, 413);
  const bytes = await context.request.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > max) return json({ ok: false, error: `Fichier vide ou trop lourd (${Math.round(max / 1024 / 1024)} Mo maximum).` }, 413);
  if (!sniffMatches(type, new Uint8Array(bytes.slice(0, 16)))) return json({ ok: false, error: "Le contenu du fichier ne correspond pas à son format." }, 415);

  const key = `podcasts/${grant.kind}-${crypto.randomUUID()}.${extension}`;
  await context.env.MEDIA_BUCKET.put(key, bytes, {
    httpMetadata: { contentType: type, contentDisposition: "inline", cacheControl: "public, max-age=31536000, immutable" },
  });
  return json({ ok: true, url: `${context.env.MEDIA_PUBLIC_URL.replace(/\/$/, "")}/${key}`, kind: grant.kind, mediaKind: type.startsWith("video/") ? "video" : grant.kind === "audio" ? "audio" : undefined });
}
