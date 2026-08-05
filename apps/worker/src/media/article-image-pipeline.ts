import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { convertToWebp, downloadImage } from "./remote-image";
import { createMediaStorage } from "./media-storage";
import { assignMediaToArticle, createMediaAsset, findDuplicateMedia, isMediaAssignedToAnotherArticle } from "./media-library";
import { appendExcludedTerms, generateImageSearchQuery } from "./image-query-generator";
import { isBlockedDomain, isFromBlockedDomain, isLikelyNonEditorialImage, meetsMinimumScore, scoreImageCandidate } from "./image-search";
import type { ImageCandidate } from "./media-types";

type PipelineEnv = {
  DB: D1Database; MEDIA_BUCKET?: R2Bucket; IMAGES?: ImagesBinding; MEDIA_PUBLIC_URL?: string;
  IMAGE_SCRAPER_URL?: string; IMAGE_SCRAPER_SECRET?: string; IMAGE_SCRAPER_ENABLED?: string;
  IMAGE_SCRAPER_MAX_QUERIES?: string; IMAGE_SCRAPER_MAX_RESULTS?: string; IMAGE_SEARCH_DAILY_LIMIT?: string;
  PUBLIC_SITE_URL?: string;
};
type ArticleTable = "articles" | "article_drafts";
function today() { return new Date().toISOString().slice(0, 10); }
function log(event: string, fields: Record<string, unknown>) { console.log(JSON.stringify({ event: "IMAGE_PIPELINE", action: event, timestamp: new Date().toISOString(), ...fields })); }
function lockKey(table: ArticleTable, id: string) { return table === "articles" ? id : `draft:${id}`; }

async function acquireLock(db: D1Database, articleId: string) {
  const expires = new Date(Date.now() + 10 * 60_000).toISOString();
  const result = await db.prepare("INSERT INTO image_processing_locks (article_id, expires_at) VALUES (?, ?) ON CONFLICT(article_id) DO UPDATE SET locked_at=CURRENT_TIMESTAMP, expires_at=excluded.expires_at WHERE image_processing_locks.expires_at < CURRENT_TIMESTAMP").bind(articleId, expires).run();
  return (result.meta.changes ?? 0) > 0;
}
async function releaseLock(db: D1Database, articleId: string) { await db.prepare("DELETE FROM image_processing_locks WHERE article_id = ?").bind(articleId).run(); }
async function usage(db: D1Database, field: "request_count" | "success_count" | "failure_count" | "cache_hit_count") {
  await db.prepare(`INSERT INTO image_api_usage (id, provider, usage_date, ${field}) VALUES (?, 'google-playwright', ?, 1) ON CONFLICT(provider, usage_date) DO UPDATE SET ${field} = ${field} + 1, updated_at = CURRENT_TIMESTAMP`).bind(`google_${today()}`, today()).run();
}
async function mark(db: D1Database, table: ArticleTable, id: string, status: string, complete = true) {
  await db.prepare(`UPDATE ${table} SET image_search_completed = ?, image_search_status = ?, image_status = ?, image_search_completed_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE image_search_completed_at END, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(complete ? 1 : 0, status, status, complete ? 1 : 0, id).run();
}
const FALLBACK_VARIANTS: Record<string, string[]> = {
  france: ["paris-skyline", "national-assembly", "french-village", "heatwave-city"],
  international: ["global-map", "world-flags", "diplomacy-summit", "europe-security"],
  tech: ["server-room", "ai-network", "data-center", "digital-interface"],
  sport: ["stadium", "football-match", "athletics-track", "sports-arena"],
  politique: ["parliament-hemicycle", "government-press", "election-campaign", "social-dialogue-table"],
  science: ["laboratory", "microscope-analysis", "research-lab", "space-exploration"],
  culture: ["art-exhibition", "cinema-hall", "concert-stage", "library-books"],
};
function categoryFallbackUrl(env: PipelineEnv, category?: string | null, articleId = ""): string {
  const slug = String(category ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const file = slug.includes("sport") ? "sport" : slug.includes("tech") ? "tech" : slug.includes("science") ? "science" : slug.includes("culture") ? "culture" : slug.includes("international") ? "international" : slug.includes("polit") ? "politique" : "france";
  const variants = FALLBACK_VARIANTS[file] ?? FALLBACK_VARIANTS.france;
  let hash = 0;
  for (const char of String(articleId)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  const variant = variants[Math.abs(hash) % variants.length] ?? variants[0];
  const publicBase = (env.MEDIA_PUBLIC_URL ?? "").replace(/\/$/, "");
  if (publicBase) return `${publicBase}/fallbacks/${file}-${variants.indexOf(variant) + 1}.webp`;
  return `${(env.PUBLIC_SITE_URL ?? "https://bobo-news.com").replace(/\/$/, "")}/media/photos/${file}/${variant}.webp`;
}
async function fallback(db: D1Database, table: ArticleTable, id: string, env?: PipelineEnv, category?: string | null) {
  if (env) {
    const url = categoryFallbackUrl(env, category, id);
    const result = await db.prepare(`UPDATE ${table} SET image_url = ?, featured_image_url = ?, image_source_url = ?, image_source_page = NULL, image_kind = 'fallback', image_source = 'category-fallback', image_status = 'fallback', image_search_provider = 'fallback', image_search_completed = 1, image_search_status = 'fallback', image_search_locked = 1, image_search_completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(url, url, url, id).run();
    if ((result.meta.changes ?? 0) < 1) throw new Error(`D1_FALLBACK_UPDATE_FAILED:${table}:${id}`);
    return url;
  }
  await mark(db, table, id, "fallback", true); return null;
}

async function searchGoogleImages(env: PipelineEnv, query: string): Promise<ImageCandidate[]> {
  if (!env.IMAGE_SCRAPER_URL || !env.IMAGE_SCRAPER_SECRET) throw new Error("IMAGE_SCRAPER_NOT_CONFIGURED");
  const response = await fetch(env.IMAGE_SCRAPER_URL.replace(/\/$/, ""), {
    method: "POST", headers: { authorization: `Bearer ${env.IMAGE_SCRAPER_SECRET}`, "content-type": "application/json" },
    body: JSON.stringify({ query, maxResults: Number(env.IMAGE_SCRAPER_MAX_RESULTS ?? 12) }), signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`GOOGLE_IMAGES_HTTP_${response.status}`);
  const data = await response.json() as { candidates?: Array<{ url: string; width?: number; height?: number; alt?: string; sourcePage?: string }> };
  return (data.candidates ?? []).map((candidate, index): ImageCandidate => ({
    title: candidate.alt ?? query, imageUrl: candidate.url, thumbnailUrl: candidate.url, sourcePageUrl: candidate.sourcePage ?? "https://www.google.com/", sourceDomain: (() => { try { return new URL(candidate.url).hostname; } catch { return ""; } })(), sourceName: "Google Images", width: Number(candidate.width ?? 0), height: Number(candidate.height ?? 0), provider: "google-playwright", providerPosition: index + 1,
  }));
}

async function searchOpenverseImages(query: string): Promise<ImageCandidate[]> {
  const url = new URL("https://api.openverse.org/v1/images/"); url.searchParams.set("q", query); url.searchParams.set("page_size", "12"); url.searchParams.set("mature", "false");
  const response = await fetch(url, { headers: { "user-agent": "BoboNews/1.0 (image-search)" }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`OPENVERSE_HTTP_${response.status}`);
  const data = await response.json() as { results?: Array<{ url?: string; title?: string; width?: number; height?: number; creator?: string; foreign_landing_url?: string }> };
  return (data.results ?? []).filter((item) => item.url).map((item, index): ImageCandidate => ({
    title: String(item.title ?? query), imageUrl: String(item.url), thumbnailUrl: String(item.url), sourcePageUrl: String(item.foreign_landing_url ?? "https://openverse.org/"), sourceDomain: (() => { try { return new URL(String(item.url)).hostname; } catch { return ""; } })(), sourceName: "Openverse", width: Number(item.width ?? 0), height: Number(item.height ?? 0), provider: "openverse", providerPosition: index + 1, credit: item.creator ? `Photo par ${item.creator} / Openverse` : "Openverse",
  }));
}

export async function resolveAndPersistArticleImage(env: PipelineEnv, article: { id: string; title: string; summary?: string | null; excerpt?: string | null; category?: string | null; tags?: string[]; image_url?: string | null; image_alt?: string | null; featured_image_media_id?: string | null; featured_image_locked?: number | null; image_search_completed?: number | null }, table: ArticleTable = "articles", options: { forceSearch?: boolean } = {}) {
  const start = Date.now(); const id = String(article.id); const lockId = lockKey(table, id); const force = options.forceSearch === true;
  if (!force && (article.image_search_completed || article.image_url?.startsWith("/media/"))) return { status: "already-stored", imageUrl: article.image_url };
  if (article.featured_image_locked && article.featured_image_media_id) return { status: "locked", mediaId: article.featured_image_media_id };
  if (!(await acquireLock(env.DB, lockId))) return { status: "in_progress" };
  try {
    const current = await env.DB.prepare(`SELECT image_url, image_kind, featured_image_url, featured_image_media_id, featured_image_locked, image_search_completed, image_search_locked FROM ${table} WHERE id = ?`).bind(id).first<any>();
    if (!force && (current?.featured_image_locked || current?.image_search_locked)) return { status: "search_already_completed" };
    if (!force && (current?.featured_image_url || current?.featured_image_media_id || (current?.image_url?.startsWith("/media/") && !["fallback", "stock", "placeholder"].includes(current?.image_kind)))) { await mark(env.DB, table, id, "ready"); return { status: "already-stored", imageUrl: current?.featured_image_url ?? current?.image_url }; }
    if (env.IMAGE_SCRAPER_ENABLED === "false" || !env.IMAGE_SCRAPER_URL || !env.IMAGE_SCRAPER_SECRET || !env.MEDIA_BUCKET || !env.MEDIA_PUBLIC_URL || !env.IMAGES) { const fallbackUrl = await fallback(env.DB, table, id, env, article.category); log("fallback", { articleId: id, reason: "configuration", url: fallbackUrl }); return { status: "fallback", imageUrl: fallbackUrl }; }
    const plan = generateImageSearchQuery({ ...article, summary: article.summary ?? undefined, excerpt: article.excerpt ?? undefined, category: article.category ?? undefined }); const queries = [plan.primaryQuery, ...plan.alternativeQueries].slice(0, Number(env.IMAGE_SCRAPER_MAX_QUERIES ?? 3));
    await env.DB.prepare(`UPDATE ${table} SET image_query = ?, image_search_provider = 'google-playwright', image_search_status = 'searching', image_status = 'searching', image_search_locked = 1, image_search_started_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(appendExcludedTerms(plan.primaryQuery, plan.excludedTerms), id).run();
    log("start", { articleId: id, title: article.title, subjectType: plan.subjectType, entity: plan.entities.people[0] ?? plan.entities.organizations[0] ?? plan.entities.locations[0] ?? plan.entities.mainTopic, primaryQuery: plan.primaryQuery, queries });
    const storage = createMediaStorage(env.MEDIA_BUCKET, env.MEDIA_PUBLIC_URL);
    let selected: { mediaId: string; url: string; query: string; score: number; sourceUrl: string; sourcePage: string; provider: ImageCandidate["provider"]; sourceName: string } | null = null;
    let googleBlocked = false;
    for (const rawQuery of queries) {
      const query = appendExcludedTerms(rawQuery, plan.excludedTerms);
      try {
        await usage(env.DB, "request_count"); const candidates = await searchGoogleImages(env, query); log("candidates", { articleId: id, query, count: candidates.length });
        const ranked = candidates.map((candidate) => ({ candidate, score: scoreImageCandidate(candidate, query.split(/\s+/)) })).sort((a, b) => b.score - a.score);
        for (const { candidate, score } of ranked) {
          if (selected || isFromBlockedDomain(candidate.imageUrl) || (candidate.sourceDomain && isBlockedDomain(candidate.sourceDomain)) || isLikelyNonEditorialImage(candidate) || candidate.width < 800 || candidate.height < 450 || !meetsMinimumScore(score)) continue;
          try {
            await mark(env.DB, table, id, "downloading", false); const downloaded = await downloadImage(candidate.imageUrl); const optimized = await convertToWebp(env.IMAGES, downloaded); const duplicate = await findDuplicateMedia(env.DB, optimized.sha256, candidate.imageUrl);
            if (duplicate && await isMediaAssignedToAnotherArticle(env.DB, duplicate.id, lockKey(table, id))) throw new Error("MEDIA_ALREADY_ASSIGNED_TO_ANOTHER_ARTICLE");
            const media = duplicate ?? await createMediaAsset(env.DB, storage!, optimized, candidate, query, article.category ?? "", article.title);
            selected = { mediaId: media.id, url: duplicate?.public_url_article ?? media.publicUrl, query, score, sourceUrl: candidate.imageUrl, sourcePage: candidate.sourcePageUrl, provider: candidate.provider, sourceName: candidate.sourceName }; log("selected", { articleId: id, query, provider: candidate.provider, score, sourceUrl: candidate.imageUrl, width: downloaded.width, height: downloaded.height });
          } catch (error) { log("candidate_rejected", { articleId: id, reason: error instanceof Error ? error.message : "unknown" }); }
        }
        if (selected) break;
      } catch (error) { await usage(env.DB, "failure_count"); const reason = error instanceof Error ? error.message : "unknown"; googleBlocked ||= reason === "GOOGLE_BLOCKED"; log("search_failed", { articleId: id, query, provider: "google-playwright", reason }); if (googleBlocked) break; }
    }
    if (!selected) {
      try {
        const fallbackQuery = plan.primaryQuery; const candidates = await searchOpenverseImages(fallbackQuery); log("fallback_candidates", { articleId: id, provider: "openverse", query: fallbackQuery, count: candidates.length, reason: googleBlocked ? "GOOGLE_BLOCKED" : "GOOGLE_NO_RESULTS" });
        for (const candidate of candidates) {
          const score = scoreImageCandidate(candidate, fallbackQuery.split(/\s+/));
          if (isFromBlockedDomain(candidate.imageUrl) || isLikelyNonEditorialImage(candidate) || candidate.width < 800 || candidate.height < 450 || !meetsMinimumScore(score)) continue;
          try { await mark(env.DB, table, id, "downloading", false); const downloaded = await downloadImage(candidate.imageUrl); const optimized = await convertToWebp(env.IMAGES, downloaded); const duplicate = await findDuplicateMedia(env.DB, optimized.sha256, candidate.imageUrl); if (duplicate && await isMediaAssignedToAnotherArticle(env.DB, duplicate.id, lockKey(table, id))) throw new Error("MEDIA_ALREADY_ASSIGNED_TO_ANOTHER_ARTICLE"); const media = duplicate ?? await createMediaAsset(env.DB, storage!, optimized, candidate, fallbackQuery, article.category ?? "", article.title); selected = { mediaId: media.id, url: duplicate?.public_url_article ?? media.publicUrl, query: fallbackQuery, score, sourceUrl: candidate.imageUrl, sourcePage: candidate.sourcePageUrl, provider: candidate.provider, sourceName: candidate.sourceName }; break; } catch (error) { log("fallback_candidate_rejected", { articleId: id, provider: "openverse", reason: error instanceof Error ? error.message : "unknown" }); }
        }
      } catch (error) { log("fallback_failed", { articleId: id, provider: "openverse", reason: error instanceof Error ? error.message : "unknown" }); }
    }
    if (!selected) { const fallbackUrl = await fallback(env.DB, table, id, env, article.category); return { status: "fallback-no-acceptable-image", imageUrl: fallbackUrl }; }
    await usage(env.DB, "success_count"); await assignMediaToArticle(env.DB, table, id, selected.mediaId, selected.url, article.title, selected.sourceName, selected.query); await env.DB.prepare(`UPDATE ${table} SET image_source_url = ?, image_source_page = ?, image_query = ?, image_search_provider = ? WHERE id = ?`).bind(selected.sourceUrl, selected.sourcePage, selected.query, selected.provider, id).run(); await mark(env.DB, table, id, "ready", true);
    log("complete", { articleId: id, query: selected.query, provider: selected.provider, score: selected.score, stored: selected.url, durationMs: Date.now() - start, status: "ready" }); return { status: "external", mediaId: selected.mediaId, imageUrl: selected.url, provider: selected.provider };
  } finally { await releaseLock(env.DB, lockId); }
}
