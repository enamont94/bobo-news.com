import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { buildMediaQuery, normalizeMediaQuery, hashMediaQuery } from "./media-query";
import { convertToWebp, downloadImage } from "./remote-image";
import { createMediaStorage } from "./media-storage";
import { assignMediaToArticle, createMediaAsset, findDuplicateMedia, findInternalMedia } from "./media-library";
import type { ImageCandidate } from "./media-types";

type PipelineEnv = { DB: D1Database; MEDIA_BUCKET?: R2Bucket; IMAGES?: ImagesBinding; MEDIA_PUBLIC_URL?: string; SERPER_API_KEY?: string; IMAGE_SEARCH_ENABLED?: string; SERPER_IMAGE_SEARCH_ENABLED?: string; SERPER_IMAGE_COUNTRY?: string; SERPER_IMAGE_LANGUAGE?: string; IMAGE_SEARCH_DAILY_LIMIT?: string; IMAGE_SEARCH_TOTAL_LIMIT?: string; SERPER_TOTAL_CREDITS?: string };

function today() { return new Date().toISOString().slice(0, 10); }
function log(event: string, fields: Record<string, unknown>) { console.log(JSON.stringify({ event, timestamp: new Date().toISOString(), ...fields })); }

type ArticleTable = "articles" | "article_drafts";

// article_media / image_processing_locks / serper_image_usage are keyed by a
// bare TEXT article_id with no table column, so `articles` and
// `article_drafts` rows must not collide in that shared id space. `articles`
// keeps its historical bare id (existing rows depend on it); drafts get a
// `draft:` prefix.
function lockKey(table: ArticleTable, id: string) { return table === "articles" ? id : `draft:${id}`; }

async function acquireLock(db: D1Database, articleId: string) {
  const expires = new Date(Date.now() + 10 * 60_000).toISOString();
  const result = await db.prepare("INSERT INTO image_processing_locks (article_id, expires_at) VALUES (?, ?) ON CONFLICT(article_id) DO UPDATE SET locked_at=CURRENT_TIMESTAMP, expires_at=excluded.expires_at WHERE image_processing_locks.expires_at < CURRENT_TIMESTAMP").bind(articleId, expires).run();
  return (result.meta.changes ?? 0) > 0;
}

async function releaseLock(db: D1Database, articleId: string) { await db.prepare("DELETE FROM image_processing_locks WHERE article_id = ?").bind(articleId).run(); }

async function withinQuota(db: D1Database, env: PipelineEnv): Promise<boolean> {
  const dailyLimit = Number(env.IMAGE_SEARCH_DAILY_LIMIT ?? 2500);
  const totalLimit = Number(env.SERPER_TOTAL_CREDITS ?? env.IMAGE_SEARCH_TOTAL_LIMIT ?? 2500);
  const [daily, total] = await Promise.all([
    db.prepare("SELECT request_count FROM image_api_usage WHERE provider = 'serper' AND usage_date = ?").bind(today()).first<{ request_count: number }>(),
    db.prepare("SELECT COALESCE(SUM(request_count), 0) AS request_count FROM image_api_usage WHERE provider = 'serper'").first<{ request_count: number }>(),
  ]);
  return (daily?.request_count ?? 0) < dailyLimit && (total?.request_count ?? 0) < totalLimit;
}

async function incrementUsage(db: D1Database, field: "request_count" | "success_count" | "failure_count" | "cache_hit_count" | "media_library_hit_count") {
  const id = `serper_${today()}`;
  await db.prepare(`INSERT INTO image_api_usage (id, provider, usage_date, ${field}) VALUES (?, 'serper', ?, 1) ON CONFLICT(provider, usage_date) DO UPDATE SET ${field} = ${field} + 1, updated_at = CURRENT_TIMESTAMP`).bind(id, today()).run();
}

export async function reserveSerperCall(db: D1Database, articleId: string, query: string) {
  const result = await db.prepare("INSERT INTO serper_image_usage (id, article_id, search_query, normalized_query, status, credits_used) VALUES (?, ?, ?, ?, 'reserved', 1) ON CONFLICT(article_id) DO NOTHING").bind(`serper_${crypto.randomUUID()}`, articleId, query, normalizeMediaQuery(query)).run();
  return (result.meta.changes ?? 0) === 1;
}

async function markSearchCompleted(db: D1Database, table: ArticleTable, articleId: string, status: string, completed = true) {
  await db.prepare(`UPDATE ${table} SET image_search_completed = ?, image_search_status = ?, image_search_completed_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE image_search_completed_at END, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(completed ? 1 : 0, status, completed ? 1 : 0, articleId).run();
}

async function markFallback(db: D1Database, table: ArticleTable, articleId: string) {
  await db.prepare(`UPDATE ${table} SET image_search_completed = 1, image_search_status = 'fallback', image_search_locked = 1, image_search_completed_at = CURRENT_TIMESTAMP, image_status = 'fallback', updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(articleId).run();
}

export async function resolveAndPersistArticleImage(env: PipelineEnv, article: { id: string; title: string; category?: string | null; image_url?: string | null; featured_image_media_id?: string | null; featured_image_locked?: number | null; image_alt?: string | null; image_search_completed?: number | null }, table: ArticleTable = "articles", options: { forceSearch?: boolean } = {}) {
  const start = Date.now();
  const lockId = lockKey(table, String(article.id));
  const forceSearch = options.forceSearch === true;
  if (!forceSearch && article.image_search_completed) return { status: "search_already_completed" };
  if (article.featured_image_locked && article.featured_image_media_id) return { status: "locked", mediaId: article.featured_image_media_id };
  if (!(await acquireLock(env.DB, lockId))) return { status: "in_progress" };
  try {
    const current = await env.DB.prepare(`SELECT image_url, image_kind, featured_image_url, featured_image_media_id, featured_image_locked, image_search_completed, image_search_locked FROM ${table} WHERE id = ?`).bind(article.id).first<any>();
    if (current?.featured_image_locked || current?.image_search_locked) { await markFallback(env.DB, table, article.id); return { status: "fallback-locked" }; }
    if (!forceSearch) {
      if (current?.image_search_completed) return { status: "search_already_completed" };
      if (current?.featured_image_url) { await markSearchCompleted(env.DB, table, article.id, "stored"); return { status: "already-stored", imageUrl: current.featured_image_url }; }
      if (current?.featured_image_media_id) { await markSearchCompleted(env.DB, table, article.id, "existing"); return { status: "existing", mediaId: current.featured_image_media_id }; }
      const hasUsableInternalImage = typeof current?.image_url === "string"
        && current.image_url.startsWith("/media/")
        && !["stock", "fallback", "placeholder"].includes(String(current.image_kind ?? "").toLowerCase());
      if (hasUsableInternalImage) { await markSearchCompleted(env.DB, table, article.id, "stored"); return { status: "existing-url", url: current.image_url }; }
    }
    const query = buildMediaQuery(article.title, article.category ?? undefined);
    const normalized = normalizeMediaQuery(query);
    const queryHash = await hashMediaQuery(query);
    const internal = await findInternalMedia(env.DB, article.category ?? "", query);
    if (internal?.public_url_article) {
      await incrementUsage(env.DB, "media_library_hit_count");
      await assignMediaToArticle(env.DB, table, article.id, internal.id, internal.public_url_article, article.title, internal.original_source_domain ?? "Médiathèque Bobo News", query);
      await markSearchCompleted(env.DB, table, article.id, "internal");
      log("media_library_hit", { articleId: article.id, table, query, durationMs: Date.now() - start });
      return { status: "internal", mediaId: internal.id };
    }
    const cached = await env.DB.prepare("SELECT selected_media_id FROM image_search_cache WHERE query_hash = ? AND expires_at > CURRENT_TIMESTAMP").bind(queryHash).first<{ selected_media_id: string | null }>();
    if (cached?.selected_media_id) {
      const media = await env.DB.prepare("SELECT * FROM media_assets WHERE id = ? AND status = 'active'").bind(cached.selected_media_id).first<any>();
      if (media?.public_url_article) {
        await incrementUsage(env.DB, "cache_hit_count");
        await assignMediaToArticle(env.DB, table, article.id, media.id, media.public_url_article, article.title, media.original_source_domain ?? "Médiathèque Bobo News", query);
        await markSearchCompleted(env.DB, table, article.id, "cache");
        log("image_search_cache_hit", { articleId: article.id, table, query, durationMs: Date.now() - start });
        return { status: "cache", mediaId: media.id };
      }
    }
    const storage = createMediaStorage(env.MEDIA_BUCKET, env.MEDIA_PUBLIC_URL);
    if (!storage || !env.IMAGES) {
      log("image_search_preflight_failed", { articleId: article.id, table, reason: !storage ? "storage_not_configured" : "images_binding_not_configured", durationMs: Date.now() - start });
      await markFallback(env.DB, table, article.id);
      return { status: "fallback-storage-not-configured" };
    }
    if (!env.SERPER_API_KEY || (env.SERPER_IMAGE_SEARCH_ENABLED ?? env.IMAGE_SEARCH_ENABLED) === "false") {
      log("image_search_preflight_failed", { articleId: article.id, table, reason: !env.SERPER_API_KEY ? "serper_api_key_missing" : "image_search_disabled", durationMs: Date.now() - start });
      await markFallback(env.DB, table, article.id);
      return { status: "fallback-serper-not-configured" };
    }
    if (!(await withinQuota(env.DB, env))) { await markFallback(env.DB, table, article.id); return { status: "fallback-quota-exceeded" }; }
    const usageCreated = await reserveSerperCall(env.DB, lockId, query);
    if (!usageCreated) { await markFallback(env.DB, table, article.id); return { status: "search-already-consumed" }; }
    await env.DB.prepare(`UPDATE ${table} SET image_query = ?, image_search_provider = 'serper', image_search_status = 'reserved', image_search_locked = 1, image_search_started_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(query, article.id).run();
    await incrementUsage(env.DB, "request_count");
    let candidates: ImageCandidate[] = [];
    let requestStatus: number | null = null;
    try {
      await env.DB.prepare(`UPDATE ${table} SET image_search_status = 'searching', updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(article.id).run();
      await env.DB.prepare("UPDATE serper_image_usage SET status = 'called' WHERE article_id = ?").bind(lockId).run();
      const response = await fetch("https://google.serper.dev/images", { method: "POST", headers: { "X-API-KEY": env.SERPER_API_KEY ?? "", "Content-Type": "application/json" }, body: JSON.stringify({ q: query, gl: env.SERPER_IMAGE_COUNTRY ?? "fr", hl: env.SERPER_IMAGE_LANGUAGE ?? "fr", num: 20 }), signal: AbortSignal.timeout(8000) });
      requestStatus = response.status;
      await env.DB.prepare("UPDATE serper_image_usage SET request_status = ? WHERE article_id = ?").bind(response.status, lockId).run();
      if (!response.ok) throw new Error(`SERPER_HTTP_${response.status}`);
      const data = await response.json() as { images?: any[] };
      candidates = (data.images ?? []).flatMap((x): ImageCandidate[] => {
        if (!x?.imageUrl) return [];
        return [{ title: String(x.title ?? query), imageUrl: String(x.imageUrl), thumbnailUrl: String(x.thumbnailUrl ?? ""), sourcePageUrl: String(x.link ?? ""), sourceDomain: String(x.domain ?? ""), sourceName: String(x.source ?? x.domain ?? "Serper"), width: Number(x.imageWidth ?? 0), height: Number(x.imageHeight ?? 0), provider: "serper", providerPosition: Number(x.position ?? 1), ...(x.copyright ? { copyrightNotice: String(x.copyright) } : {}), ...(x.creator ? { creator: String(x.creator) } : {}), ...(x.credit ? { credit: String(x.credit) } : {}) }];
      });
    } catch (error) {
      await incrementUsage(env.DB, "failure_count");
      await env.DB.prepare("UPDATE serper_image_usage SET request_status = ?, status = 'failed' WHERE article_id = ?").bind(requestStatus, lockId).run();
      await markSearchCompleted(env.DB, table, article.id, "failed");
      await markFallback(env.DB, table, article.id);
      log("serper_request_failed", { articleId: article.id, table, query, durationMs: Date.now() - start });
      return { status: "fallback-provider-error" };
    }
    await markSearchCompleted(env.DB, table, article.id, "downloading", false);
    let selected: { mediaId: string; url: string } | null = null;
    const { isFromBlockedDomain, isBlockedDomain, isLikelyNonEditorialImage, scoreImageCandidate, meetsMinimumScore } = await import("./image-search");
    const queryTerms = normalized.split("-");
    log("image_query_generated", { articleId: article.id, table, title: article.title, query });

    // The image bytes and the page they were found on can live on different
    // hosts (a CDN vs. the newsroom's own domain) — both must be checked,
    // otherwise a banned outlet's photo passes as long as its CDN hostname
    // isn't itself on the list.
    const isBlockedCandidate = (candidate: ImageCandidate) =>
      isFromBlockedDomain(candidate.imageUrl) || (!!candidate.sourceDomain && isBlockedDomain(candidate.sourceDomain));

    const ranked = candidates
      .filter((candidate) => (!candidate.width || candidate.width >= 800) && (!candidate.height || candidate.height >= 450))
      .map((candidate) => ({ candidate, score: scoreImageCandidate(candidate, queryTerms) }))
      .sort((a, b) => b.score - a.score);

    for (const { candidate, score } of ranked) {
      if (selected) break;
      if (isBlockedCandidate(candidate)) {
        log("image_candidate_rejected", { articleId: article.id, table, position: candidate.providerPosition, reason: "BLOCKED_DOMAIN" });
        continue;
      }
      if (isLikelyNonEditorialImage(candidate)) {
        log("image_candidate_rejected", { articleId: article.id, table, position: candidate.providerPosition, reason: "LIKELY_TABLE_OR_SCREENSHOT" });
        continue;
      }
      if (!meetsMinimumScore(score)) {
        log("image_candidate_rejected", { articleId: article.id, table, position: candidate.providerPosition, reason: "SCORE_TOO_LOW", score });
        continue;
      }
      try {
        const downloaded = await convertToWebp(env.IMAGES, await downloadImage(candidate.imageUrl));
        const duplicate = await findDuplicateMedia(env.DB, downloaded.sha256, candidate.imageUrl);
        if (duplicate) selected = { mediaId: duplicate.id, url: duplicate.public_url_article };
        else { const media = await createMediaAsset(env.DB, storage, downloaded, candidate, query, article.category ?? "", article.title); selected = { mediaId: media.id, url: media.publicUrl }; }
        if (selected) log("image_candidate_selected", { articleId: article.id, table, position: candidate.providerPosition, score, source: candidate.sourceDomain, imageUrl: candidate.imageUrl });
      } catch (error) { log("image_candidate_rejected", { articleId: article.id, table, position: candidate.providerPosition, reason: error instanceof Error ? error.message : "unknown" }); }
    }
    await env.DB.prepare("INSERT INTO image_search_cache (id, query, normalized_query, query_hash, provider, results_json, selected_media_id, expires_at) VALUES (?, ?, ?, ?, 'serper', ?, ?, datetime('now', '+14 days')) ON CONFLICT(query_hash) DO UPDATE SET results_json=excluded.results_json, selected_media_id=excluded.selected_media_id, request_count=image_search_cache.request_count+1, last_requested_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP").bind(`search_${crypto.randomUUID()}`, query, normalized, queryHash, JSON.stringify(candidates), selected?.mediaId ?? null).run();
    if (!selected) { await env.DB.prepare("UPDATE serper_image_usage SET status = 'failed' WHERE article_id = ?").bind(lockId).run(); await markFallback(env.DB, table, article.id); return { status: "fallback-no-acceptable-image" }; }
    await incrementUsage(env.DB, "success_count");
    await assignMediaToArticle(env.DB, table, article.id, selected.mediaId, selected.url, article.title, "Serper", query);
    await env.DB.prepare("UPDATE serper_image_usage SET success = 1, status = 'success' WHERE article_id = ?").bind(lockId).run();
    await env.DB.prepare(`UPDATE ${table} SET featured_image_url = ?, image_search_status = 'stored', image_search_locked = 1, image_search_completed = 1, image_search_completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(selected.url, article.id).run();
    log("image_search_success", { articleId: article.id, table, query, candidates: candidates.length, durationMs: Date.now() - start });
    return { status: "external", mediaId: selected.mediaId };
  } finally { await releaseLock(env.DB, lockId); }
}
