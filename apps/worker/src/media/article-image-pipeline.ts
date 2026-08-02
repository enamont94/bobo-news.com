import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { buildMediaQuery, normalizeMediaQuery, hashMediaQuery } from "./media-query";
import { downloadImage } from "./remote-image";
import { createMediaStorage } from "./media-storage";
import { assignMediaToArticle, createMediaAsset, findDuplicateMedia, findInternalMedia } from "./media-library";
import type { ImageCandidate } from "./media-types";

type PipelineEnv = { DB: D1Database; MEDIA_BUCKET?: R2Bucket; MEDIA_PUBLIC_URL?: string; SERPER_API_KEY?: string; IMAGE_SEARCH_ENABLED?: string; IMAGE_SEARCH_DAILY_LIMIT?: string };

function today() { return new Date().toISOString().slice(0, 10); }
function log(event: string, fields: Record<string, unknown>) { console.log(JSON.stringify({ event, timestamp: new Date().toISOString(), ...fields })); }

async function searchSerper(env: PipelineEnv, query: string): Promise<ImageCandidate[]> {
  if (!env.SERPER_API_KEY || env.IMAGE_SEARCH_ENABLED === "false") return [];
  const response = await fetch("https://google.serper.dev/images", { method: "POST", headers: { "X-API-KEY": env.SERPER_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ q: query, gl: "fr", hl: "fr", num: 5 }), signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`SERPER_HTTP_${response.status}`);
  const data = await response.json() as { images?: any[] };
  return (data.images ?? []).filter((x) => x?.imageUrl).map((x, index) => ({ title: String(x.title ?? query), imageUrl: String(x.imageUrl), thumbnailUrl: String(x.thumbnailUrl ?? ""), sourcePageUrl: String(x.link ?? ""), sourceDomain: String(x.domain ?? ""), sourceName: String(x.source ?? x.domain ?? "Serper"), width: Number(x.imageWidth ?? 0), height: Number(x.imageHeight ?? 0), provider: "serper" as const, providerPosition: Number(x.position ?? index + 1), copyrightNotice: x.copyright ? String(x.copyright) : undefined, creator: x.creator ? String(x.creator) : undefined, credit: x.credit ? String(x.credit) : undefined }));
}

async function acquireLock(db: D1Database, articleId: string) {
  const expires = new Date(Date.now() + 10 * 60_000).toISOString();
  const result = await db.prepare("INSERT INTO image_processing_locks (article_id, expires_at) VALUES (?, ?) ON CONFLICT(article_id) DO UPDATE SET locked_at=CURRENT_TIMESTAMP, expires_at=excluded.expires_at WHERE image_processing_locks.expires_at < CURRENT_TIMESTAMP").bind(articleId, expires).run();
  return (result.meta.changes ?? 0) > 0;
}

async function releaseLock(db: D1Database, articleId: string) { await db.prepare("DELETE FROM image_processing_locks WHERE article_id = ?").bind(articleId).run(); }

async function withinQuota(db: D1Database, env: PipelineEnv): Promise<boolean> {
  const limit = Number(env.IMAGE_SEARCH_DAILY_LIMIT ?? 100);
  const row = await db.prepare("SELECT request_count FROM image_api_usage WHERE provider = 'serper' AND usage_date = ?").bind(today()).first<{ request_count: number }>();
  return (row?.request_count ?? 0) < limit;
}

async function incrementUsage(db: D1Database, field: "request_count" | "success_count" | "failure_count" | "cache_hit_count" | "media_library_hit_count") {
  const id = `serper_${today()}`;
  await db.prepare(`INSERT INTO image_api_usage (id, provider, usage_date, ${field}) VALUES (?, 'serper', ?, 1) ON CONFLICT(provider, usage_date) DO UPDATE SET ${field} = ${field} + 1, updated_at = CURRENT_TIMESTAMP`).bind(id, today()).run();
}

export async function resolveAndPersistArticleImage(env: PipelineEnv, article: { id: string; title: string; category?: string | null; image_url?: string | null; featured_image_media_id?: string | null; featured_image_locked?: number | null; image_alt?: string | null }) {
  const start = Date.now();
  if (article.featured_image_locked && article.featured_image_media_id) return { status: "locked", mediaId: article.featured_image_media_id };
  if (!(await acquireLock(env.DB, article.id))) return { status: "in_progress" };
  try {
    if (article.featured_image_media_id) return { status: "existing", mediaId: article.featured_image_media_id };
    const query = buildMediaQuery(article.title, article.category ?? undefined);
    const normalized = normalizeMediaQuery(query);
    const queryHash = await hashMediaQuery(query);
    const internal = await findInternalMedia(env.DB, article.category ?? "", query);
    if (internal?.public_url_article) {
      await incrementUsage(env.DB, "media_library_hit_count");
      await assignMediaToArticle(env.DB, article.id, internal.id, internal.public_url_article, article.title, internal.original_source_domain ?? "Médiathèque Bobo News", query);
      log("media_library_hit", { articleId: article.id, query, durationMs: Date.now() - start });
      return { status: "internal", mediaId: internal.id };
    }
    const cached = await env.DB.prepare("SELECT selected_media_id FROM image_search_cache WHERE query_hash = ? AND expires_at > CURRENT_TIMESTAMP").bind(queryHash).first<{ selected_media_id: string | null }>();
    if (cached?.selected_media_id) {
      const media = await env.DB.prepare("SELECT * FROM media_assets WHERE id = ? AND status = 'active'").bind(cached.selected_media_id).first<any>();
      if (media?.public_url_article) {
        await incrementUsage(env.DB, "cache_hit_count");
        await assignMediaToArticle(env.DB, article.id, media.id, media.public_url_article, article.title, media.original_source_domain ?? "Médiathèque Bobo News", query);
        log("image_search_cache_hit", { articleId: article.id, query, durationMs: Date.now() - start });
        return { status: "cache", mediaId: media.id };
      }
    }
    const storage = createMediaStorage(env.MEDIA_BUCKET, env.MEDIA_PUBLIC_URL);
    if (!storage) return { status: "storage_not_configured" };
    if (!(await withinQuota(env.DB, env))) return { status: "quota_exceeded" };
    await incrementUsage(env.DB, "request_count");
    let candidates: ImageCandidate[] = [];
    try { candidates = await searchSerper(env, query); } catch (error) { await incrementUsage(env.DB, "failure_count"); throw error; }
    let selected: { mediaId: string; url: string } | null = null;
    for (const candidate of candidates.filter((candidate) => (!candidate.width || candidate.width >= 800) && (!candidate.height || candidate.height >= 450)).slice(0, 3)) {
      try {
        const downloaded = await downloadImage(candidate.imageUrl);
        const duplicate = await findDuplicateMedia(env.DB, downloaded.sha256, candidate.imageUrl);
        if (duplicate) { selected = { mediaId: duplicate.id, url: duplicate.public_url_article }; break; }
        const media = await createMediaAsset(env.DB, storage, downloaded, candidate, query, article.category ?? "", article.title);
        selected = { mediaId: media.id, url: media.publicUrl }; break;
      } catch (error) { log("image_candidate_rejected", { articleId: article.id, position: candidate.providerPosition, reason: error instanceof Error ? error.message : "unknown" }); }
    }
    await env.DB.prepare("INSERT INTO image_search_cache (id, query, normalized_query, query_hash, provider, results_json, selected_media_id, expires_at) VALUES (?, ?, ?, ?, 'serper', ?, ?, datetime('now', '+14 days')) ON CONFLICT(query_hash) DO UPDATE SET results_json=excluded.results_json, selected_media_id=excluded.selected_media_id, request_count=image_search_cache.request_count+1, last_requested_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP").bind(`search_${crypto.randomUUID()}`, query, normalized, queryHash, JSON.stringify(candidates), selected?.mediaId ?? null).run();
    if (!selected) return { status: "no_acceptable_image" };
    await incrementUsage(env.DB, "success_count");
    await assignMediaToArticle(env.DB, article.id, selected.mediaId, selected.url, article.title, "Serper", query);
    log("image_search_success", { articleId: article.id, query, candidates: candidates.length, durationMs: Date.now() - start });
    return { status: "external", mediaId: selected.mediaId };
  } finally { await releaseLock(env.DB, article.id); }
}
