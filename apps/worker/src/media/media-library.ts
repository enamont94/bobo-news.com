import { hasReusableLicense } from "./photo-rights";
import type { D1Database } from "@cloudflare/workers-types";
import type { ImageCandidate, DownloadedImage, StoredMedia } from "./media-types";
import type { MediaStorage } from "./media-storage";

function id(prefix: string) { return `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`; }

export async function findDuplicateMedia(db: D1Database, sha256: string, sourceUrl: string) {
  // Deux requetes indexees (empreinte, puis adresse) : la version « OR LOWER(...) »
  // relisait toute la table media_assets a chaque photo candidate.
  const byHash = await db.prepare("SELECT * FROM media_assets WHERE sha256_hash = ? LIMIT 1").bind(sha256).first<any>();
  if (byHash) return byHash;
  const base = sourceUrl.split("?")[0];
  const variants = [...new Set([sourceUrl, base, base.toLowerCase()])];
  return db.prepare(`SELECT * FROM media_assets WHERE original_source_url IN (${variants.map(() => "?").join(", ")}) LIMIT 1`).bind(...variants).first<any>();
}

/** Returns true when the media is already the featured/inline asset of another article. */
export async function isMediaAssignedToAnotherArticle(db: D1Database, mediaId: string, associationKey: string) {
  const usage = await db.prepare("SELECT 1 FROM article_media WHERE media_id = ? AND article_id != ? LIMIT 1").bind(mediaId, associationKey).first();
  return Boolean(usage);
}

const GOOGLE_PROVIDERS: ReadonlyArray<ImageCandidate["provider"]> = ["google-cse", "google-playwright", "bright-data", "apify"];

/**
 * « licensed » : licence réutilisable vérifiée (défaut).
 * « google-editorial » : décision éditoriale du site de ne publier que des
 * photos issues de Google Images ; les droits ne sont PAS vérifiés et la
 * notice de la photo le dit.
 */
export type RightsBasis = "licensed" | "google-editorial";

export async function createMediaAsset(db: D1Database, storage: MediaStorage, image: DownloadedImage, candidate: ImageCandidate, query: string, category: string, altText: string, articleId: string, basis: RightsBasis = "licensed"): Promise<StoredMedia> {
  if (basis === "google-editorial" ? !GOOGLE_PROVIDERS.includes(candidate.provider) : !hasReusableLicense(candidate)) throw new Error("PHOTO_RIGHTS_UNVERIFIED");
  const mediaId = id("media");
  const key = `articles/${articleId}/cover-${image.sha256.slice(0, 16)}.webp`;
  await storage.upload(key, image, { sourceUrl: candidate.imageUrl, sourcePageUrl: candidate.sourcePageUrl, provider: candidate.provider, rightsStatus: "authorized" });
  if (!(await storage.exists(key))) { await storage.delete(key); throw new Error("R2_WRITE_VERIFICATION_FAILED"); }
  const publicUrl = storage.getPublicUrl(key);
  const result = await db.prepare(`INSERT INTO media_assets (id, original_source_url, original_source_domain, original_provider, original_result_id, storage_provider, storage_key_article, public_url_article, mime_type, extension, width, height, aspect_ratio, size_bytes, sha256_hash, title, alt_text, credit, copyright_notice, search_query, normalized_search_query, category, quality_score, relevance_score, rights_status, validation_status) VALUES (?, ?, ?, ?, ?, 'r2', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'authorized', 'validated')`).bind(mediaId, candidate.imageUrl, candidate.sourceDomain, candidate.provider, String(candidate.providerPosition), key, publicUrl, image.mimeType, image.extension, image.width, image.height, image.width && image.height ? image.width / image.height : 0, image.sizeBytes, image.sha256, candidate.title || altText, altText, candidate.credit ?? candidate.sourceName, candidate.copyrightNotice ?? null, query, query.toLowerCase(), category || null, null, null).run();
  if ((result.meta.changes ?? 0) < 1) { await storage.delete(key); throw new Error("D1_MEDIA_INSERT_FAILED"); }
  return { id: mediaId, publicUrl, sha256: image.sha256, width: image.width, height: image.height, mimeType: image.mimeType };
}

export async function assignMediaToArticle(db: D1Database, table: "articles" | "article_drafts", articleId: string, mediaId: string, publicUrl: string, altText: string, sourceName: string, query: string, locked = false, credit?: string) {
  const existing = await db.prepare(`SELECT featured_image_media_id, featured_image_locked FROM ${table} WHERE id = ?`).bind(articleId).first<any>();
  if (existing?.featured_image_locked && existing.featured_image_media_id) return { changed: false, reason: "IMAGE_LOCKED" };
  const associationKey = table === "articles" ? articleId : `draft:${articleId}`;
  const associationId = id("article_media");
  const results = await db.batch([
    db.prepare("INSERT INTO article_media (id, article_id, media_id, role, assigned_by, assignment_reason) VALUES (?, ?, ?, 'featured', 'automatic', ? ) ON CONFLICT(article_id, role) DO UPDATE SET media_id=excluded.media_id, assignment_reason=excluded.assignment_reason").bind(associationId, associationKey, mediaId, "internal-media-library"),
    db.prepare("UPDATE media_assets SET usage_count = usage_count + 1, last_used_at = CURRENT_TIMESTAMP WHERE id = ?").bind(mediaId),
    db.prepare(`UPDATE ${table} SET image_url = ?, featured_image_url = ?, image_alt = ?, image_credit = ?, image_source = ?, image_kind = 'specific', featured_image_media_id = ?, image_status = 'ready', image_search_status = 'ready', image_search_locked = 1, image_query = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(publicUrl, publicUrl, altText, credit || sourceName, sourceName, mediaId, query, articleId),
  ]);
  if ((results[2]?.meta.changes ?? 0) < 1) throw new Error("D1_ARTICLE_IMAGE_UPDATE_FAILED");
  return { changed: true, mediaId };
}

// Reuse an existing media asset only when its title/alt text genuinely shares
// a keyword with the query. A category-only match (no title overlap) used to
// be enough, which meant almost any article in a broad category ("France",
// "International"...) could be handed someone else's unrelated photo. Assets
// imported from the pre-policy `legacy` pipeline are excluded entirely: their
// original_source_domain is often a competitor newsroom the editorial policy
// bans republishing images from, and they must stay pinned to the single
// article they were originally migrated for, not be redistributed.
export async function findInternalMedia(db: D1Database, category: string, query: string) {
  const terms = query.split(/\s+/).filter((t) => t.length > 2).slice(0, 3);
  if (!terms.length) return null;
  const { isBlockedDomain } = await import("./image-search");
  const like = terms.map(() => "(LOWER(COALESCE(title,'')) LIKE ? OR LOWER(COALESCE(alt_text,'')) LIKE ?)").join(" OR ");
  const params = terms.flatMap((term) => [`%${term.toLowerCase()}%`, `%${term.toLowerCase()}%`]);
  const candidates = await db.prepare(`SELECT * FROM media_assets WHERE status = 'active' AND rights_status = 'authorized' AND width >= 1200 AND height >= 675 AND original_provider != 'legacy' AND (${like}) ORDER BY usage_count ASC, quality_score DESC LIMIT 10`).bind(...params).all<any>();
  return (candidates.results ?? []).find((row) => !row.original_source_domain || !isBlockedDomain(String(row.original_source_domain))) ?? null;
}
