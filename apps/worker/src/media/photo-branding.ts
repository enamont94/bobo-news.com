import type { D1Database, ImagesBinding, R2Bucket } from "@cloudflare/workers-types";
import { BRAND_CATEGORY_BADGES, BRAND_LOGO_BADGE } from "./brand-assets.generated";
import { BRAND_HEIGHT, BRAND_LAYOUT, BRAND_VERSION, BRAND_WIDTH, brandCategorySlug } from "./brand-layout";
import { EDITORIAL_VISUAL_KIND, EDITORIAL_VISUAL_PROVIDER } from "./editorial-visual";
import { GEMINI_ILLUSTRATION_PROVIDER } from "./illustration/config";

/**
 * Signature graphique Bobo News sur les visuels des articles publiés.
 *
 * - La photo d'origine (media_assets.public_url_article, droits vérifiés) n'est
 *   jamais modifiée : elle reste dans la médiathèque, séparément.
 * - Une déclinaison marquée (logo « Bobo-News.com » en haut à gauche, rubrique
 *   en haut à droite) est rangée à côté et devient l'image servie
 *   (image_url / featured_image_url : pages, accueil, rubriques, vignettes,
 *   Open Graph, JSON-LD, RSS).
 * - Incrustation automatisée de pastilles fixes (Cloudflare Images, binding
 *   gratuit) : ni IA générative, ni API payante.
 * - Les dates, l'URL, le titre et le texte de l'article ne sont pas modifiés.
 */

export type BrandingEnv = {
  DB: D1Database; MEDIA_BUCKET?: R2Bucket; IMAGES?: ImagesBinding; MEDIA_PUBLIC_URL?: string;
  NEWS_QUEUE?: { send(body: any, options?: { delaySeconds?: number }): Promise<unknown> };
};

const SWEEP_LIMIT = 25;
const MAX_ATTEMPTS = 3;

export async function ensureBrandingSchema(db: D1Database) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS photo_branding (
    article_id INTEGER PRIMARY KEY, media_id TEXT, category TEXT, category_slug TEXT, version TEXT NOT NULL,
    original_url TEXT, branded_url TEXT, branded_key TEXT, kind TEXT, renderer TEXT, state TEXT NOT NULL DEFAULT 'done',
    attempts INTEGER NOT NULL DEFAULT 0, error TEXT, branded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS idx_photo_branding_url ON photo_branding(branded_url)").run();
}

function decodeBase64(text: string) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function streamOf(bytes: Uint8Array | ArrayBuffer) {
  return new Response(bytes).body as unknown as ReadableStream<Uint8Array>;
}

/** Appose logo + rubrique sur une photo (recadrée en 1200×675 si besoin). */
export async function renderBrandedPhoto(images: ImagesBinding, original: ArrayBuffer, category: string | null | undefined): Promise<ArrayBuffer> {
  const badge = BRAND_CATEGORY_BADGES[brandCategorySlug(category)];
  const result = await images.input(streamOf(original))
    .transform({ width: BRAND_WIDTH, height: BRAND_HEIGHT, fit: "cover", gravity: "auto" })
    .draw(streamOf(decodeBase64(BRAND_LOGO_BADGE.png)), { top: BRAND_LAYOUT.logoTop, left: BRAND_LAYOUT.logoLeft })
    .draw(streamOf(decodeBase64(badge.png)), { top: BRAND_LAYOUT.categoryTop, right: BRAND_LAYOUT.categoryRight })
    .output({ format: "image/webp", quality: 86 });
  const bytes = await result.response().arrayBuffer();
  if (!bytes.byteLength) throw new Error("BRANDING_EMPTY_OUTPUT");
  return bytes;
}

async function sha16(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function keyFromUrl(base: string | undefined, url: string | null | undefined) {
  if (!base || !url) return null;
  const prefix = base.replace(/\/$/, "") + "/";
  return url.startsWith(prefix) ? decodeURIComponent(url.slice(prefix.length)) : null;
}

type BrandRow = {
  id: number; title: string; category: string | null; image_url: string | null; featured_image_media_id: string | null; image_kind: string | null;
  provider: string | null; storage_key_article: string | null; storage_key_original: string | null; public_url_article: string | null;
  b_original: string | null; b_branded: string | null;
};

async function loadRow(db: D1Database, articleId: number) {
  return db.prepare(`SELECT a.id, a.title, a.category, a.image_url, a.featured_image_media_id, a.image_kind,
      m.original_provider AS provider, m.storage_key_article, m.storage_key_original, m.public_url_article, b.original_url AS b_original, b.branded_url AS b_branded
    FROM article_drafts a LEFT JOIN media_assets m ON m.id = a.featured_image_media_id LEFT JOIN photo_branding b ON b.article_id = a.id
    WHERE a.id = ?`).bind(articleId).first<BrandRow>();
}

async function recordError(db: D1Database, row: BrandRow, message: string) {
  await db.prepare(`INSERT INTO photo_branding (article_id, media_id, category, category_slug, version, state, attempts, error, branded_at)
    VALUES (?, ?, ?, ?, ?, 'error', 1, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(article_id) DO UPDATE SET state = 'error', attempts = photo_branding.attempts + 1, error = excluded.error, branded_at = CURRENT_TIMESTAMP, branded_url = NULL`)
    .bind(row.id, row.featured_image_media_id, row.category, brandCategorySlug(row.category), BRAND_VERSION, message.slice(0, 300)).run();
}

/** Marque le visuel d'un article publié. Idempotent. */
export async function brandArticle(env: BrandingEnv, articleId: number): Promise<{ state: "branded" | "skipped" | "error"; url?: string; error?: string }> {
  const row = await loadRow(env.DB, articleId);
  if (!row || !row.image_url) return { state: "skipped" };
  try {
    const slug = brandCategorySlug(row.category);
    const editorial = row.provider === EDITORIAL_VISUAL_PROVIDER || row.image_kind === EDITORIAL_VISUAL_KIND;
    // Ancien visuel typographique : il n'est plus signé mais remplacé par une
    // vraie photo (moteur photo, refonte du catalogue).
    if (editorial || row.provider === GEMINI_ILLUSTRATION_PROVIDER) return { state: "skipped" }; // déjà signée, avec sa mention IA
    if (!env.MEDIA_BUCKET || !env.MEDIA_PUBLIC_URL || !env.IMAGES) throw new Error("BRANDING_BINDINGS_MISSING");
    // Photo d'origine : celle de la médiathèque, ou celle déjà enregistrée
    // quand l'image servie est elle-même une déclinaison marquée.
    // Photo brute conservée par le moteur photo : toujours la source (jamais un visuel déjà signé).
    const rawOriginal = row.storage_key_original ? `${env.MEDIA_PUBLIC_URL.replace(/\/$/, "")}/${row.storage_key_original}` : null;
    const originalUrl = rawOriginal ?? (row.image_url === row.b_branded && row.b_original ? row.b_original : (row.public_url_article ?? row.image_url));
    const originalKey = keyFromUrl(env.MEDIA_PUBLIC_URL, originalUrl) ?? (originalUrl === row.public_url_article ? row.storage_key_article : null);
    let original: ArrayBuffer;
    if (originalKey) {
      const object = await env.MEDIA_BUCKET.get(originalKey);
      if (!object) throw new Error("ORIGINAL_MISSING_IN_R2");
      original = await object.arrayBuffer();
    } else {
      const response = await fetch(originalUrl, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error(`ORIGINAL_HTTP_${response.status}`);
      original = await response.arrayBuffer();
    }
    const branded = await renderBrandedPhoto(env.IMAGES, original, row.category);
    const key = `articles/${row.id}/branded-${BRAND_VERSION}-${slug}-${await sha16(originalUrl)}.webp`;
    await env.MEDIA_BUCKET.put(key, branded, { httpMetadata: { contentType: "image/webp", cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { brand: BRAND_VERSION, original: originalUrl } });
    const url = `${env.MEDIA_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
    // Mise à jour conditionnelle : si l'image a changé entre-temps (refonte
    // photo, rédaction), on ne l'écrase pas ; le prochain passage la marquera.
    const update = await env.DB.prepare("UPDATE article_drafts SET image_url = ?, featured_image_url = ? WHERE id = ? AND image_url = ?").bind(url, url, row.id, row.image_url).run();
    if (!update.meta.changes) return { state: "skipped" };
    await upsertDone(env.DB, row, { mediaId: row.featured_image_media_id, originalUrl, url, key, kind: "photo", renderer: "cloudflare-images" });
    return { state: "branded", url };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await recordError(env.DB, row, message);
    return { state: "error", error: message };
  }
}

async function upsertDone(db: D1Database, row: BrandRow, data: { mediaId: string | null; originalUrl: string | null; url: string; key: string | null; kind: string; renderer: string }) {
  await db.prepare(`INSERT INTO photo_branding (article_id, media_id, category, category_slug, version, original_url, branded_url, branded_key, kind, renderer, state, attempts, error, branded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'done', 0, NULL, CURRENT_TIMESTAMP)
    ON CONFLICT(article_id) DO UPDATE SET media_id = excluded.media_id, category = excluded.category, category_slug = excluded.category_slug, version = excluded.version,
      original_url = excluded.original_url, branded_url = excluded.branded_url, branded_key = excluded.branded_key, kind = excluded.kind, renderer = excluded.renderer,
      state = 'done', attempts = 0, error = NULL, branded_at = CURRENT_TIMESTAMP`)
    .bind(row.id, data.mediaId, row.category, brandCategorySlug(row.category), BRAND_VERSION, data.originalUrl, data.url, data.key, data.kind, data.renderer).run();
}

/** Photo recadrée et signée en une seule transformation par le moteur photo. */
export async function registerBrandedPhoto(db: D1Database, data: { articleId: number; mediaId: string; category: string | null; originalUrl: string; url: string; key: string | null }) {
  await ensureBrandingSchema(db);
  await db.prepare(`INSERT INTO photo_branding (article_id, media_id, category, category_slug, version, original_url, branded_url, branded_key, kind, renderer, state, attempts, error, branded_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'photo', 'cloudflare-images-combined', 'done', 0, NULL, CURRENT_TIMESTAMP)
    ON CONFLICT(article_id) DO UPDATE SET media_id = excluded.media_id, category = excluded.category, category_slug = excluded.category_slug, version = excluded.version,
      original_url = excluded.original_url, branded_url = excluded.branded_url, branded_key = excluded.branded_key, kind = 'photo', renderer = excluded.renderer,
      state = 'done', attempts = 0, error = NULL, branded_at = CURRENT_TIMESTAMP`)
    .bind(data.articleId, data.mediaId, data.category, brandCategorySlug(data.category), BRAND_VERSION, data.originalUrl, data.url, data.key).run();
}

/** Articles publiés dont l'image servie n'est pas la déclinaison marquée à jour. */
// Seuls les articles récents sont signés automatiquement : le catalogue ancien n'est plus retraité.
const NEEDS_BRANDING = `a.status = 'published' AND a.published_at >= date('now', '-3 days') AND a.image_url IS NOT NULL AND TRIM(a.image_url) != '' AND COALESCE(a.image_kind, '') NOT IN ('editorial', 'generated')
  AND (b.article_id IS NULL OR b.version != ? OR b.branded_url IS NULL OR b.branded_url != a.image_url OR COALESCE(b.category, '') != COALESCE(a.category, ''))
  AND NOT (b.state = 'error' AND b.attempts >= ${MAX_ATTEMPTS} AND b.branded_at > datetime('now', '-1 day'))`;

export async function runBrandingSweep(env: BrandingEnv, options: { limit?: number; chain?: boolean } = {}) {
  await ensureBrandingSchema(env.DB);
  const limit = Math.min(Math.max(options.limit ?? SWEEP_LIMIT, 1), 50);
  const rows = (await env.DB.prepare(`SELECT a.id FROM article_drafts a LEFT JOIN photo_branding b ON b.article_id = a.id WHERE ${NEEDS_BRANDING}
    ORDER BY a.published_at DESC LIMIT ?`).bind(BRAND_VERSION, limit).all<{ id: number }>()).results ?? [];
  const counts = { branded: 0, skipped: 0, error: 0 };
  for (const { id } of rows) counts[(await brandArticle(env, id)).state]++;
  const remaining = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM article_drafts a LEFT JOIN photo_branding b ON b.article_id = a.id WHERE ${NEEDS_BRANDING}`)
    .bind(BRAND_VERSION).first<{ n: number }>())?.n ?? 0;
  if (options.chain && remaining > 0 && counts.branded > 0 && env.NEWS_QUEUE) await env.NEWS_QUEUE.send({ type: "photo_branding", chain: true, created_at: new Date().toISOString() }, { delaySeconds: 5 });
  return { ...counts, processed: rows.length, remaining };
}

export async function brandingStatus(db: D1Database) {
  await ensureBrandingSchema(db);
  const totals = await db.prepare(`SELECT COUNT(*) AS published,
      SUM(CASE WHEN b.state = 'done' AND b.branded_url = a.image_url AND b.version = ? THEN 1 ELSE 0 END) AS branded,
      SUM(CASE WHEN b.state = 'done' AND b.branded_url = a.image_url AND b.kind = 'photo' THEN 1 ELSE 0 END) AS branded_photos,
      SUM(CASE WHEN b.state = 'done' AND b.branded_url = a.image_url AND b.kind = 'editorial' THEN 1 ELSE 0 END) AS branded_editorial,
      SUM(CASE WHEN b.state = 'error' THEN 1 ELSE 0 END) AS errors,
      SUM(CASE WHEN a.image_url IS NULL OR TRIM(a.image_url) = '' THEN 1 ELSE 0 END) AS without_image
    FROM article_drafts a LEFT JOIN photo_branding b ON b.article_id = a.id WHERE a.status = 'published'`).bind(BRAND_VERSION).first<Record<string, number>>();
  const errors = (await db.prepare("SELECT article_id, error, attempts, branded_at FROM photo_branding WHERE state = 'error' ORDER BY branded_at DESC LIMIT 20").all()).results ?? [];
  return { version: BRAND_VERSION, ...totals, recent_errors: errors, cost: { euros: 0, note: "Pastilles fixes + Cloudflare Images (binding, quota gratuit) ; aucune IA générative, aucune API payante." } };
}
