import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { convertToWebp, downloadImage } from "./remote-image";
import { createMediaStorage } from "./media-storage";
import { assignMediaToArticle, createMediaAsset, findDuplicateMedia, isMediaAssignedToAnotherArticle } from "./media-library";
import { appendExcludedTerms, buildApifyArticleQuery, generateImageSearchQuery } from "./image-query-generator";
import { isBlockedDomain, isFromBlockedDomain, isLikelyNonEditorialImage, meetsMinimumScore, scoreImageCandidate } from "./image-search";
import type { ImageCandidate } from "./media-types";

type PipelineEnv = {
  DB: D1Database; MEDIA_BUCKET?: R2Bucket; IMAGES?: ImagesBinding; MEDIA_PUBLIC_URL?: string;
  IMAGE_SEARCH_DAILY_LIMIT?: string;
  BRIGHT_DATA_API_KEY?: string; BRIGHT_DATA_ZONE?: string; BRIGHT_DATA_ENDPOINT?: string;
  APIFY_API?: string; APIFY_API_2?: string; APIFY_ACTOR_ID?: string;
  GOOGLE_IMAGE_SEARCH_API_KEY?: string; GOOGLE_IMAGE_SEARCH_CX?: string;
  SERPER_API_KEY?: string;
  IMAGE_SCRAPER_SECRET?: string; IMAGE_SCRAPER_URL?: string;
  PUBLIC_SITE_URL?: string;
};
type ArticleTable = "articles" | "article_drafts";
type ArticleInput = { id: string; title: string; summary?: string | null; excerpt?: string | null; category?: string | null; tags?: string[]; source_url?: string | null; sourceUrl?: string | null; image_url?: string | null; image_alt?: string | null; featured_image_media_id?: string | null; featured_image_locked?: number | null; image_search_completed?: number | null };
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
  await db.prepare(`INSERT INTO image_api_usage (id, provider, usage_date, ${field}) VALUES (?, 'bright-data', ?, 1) ON CONFLICT(provider, usage_date) DO UPDATE SET ${field} = ${field} + 1, updated_at = CURRENT_TIMESTAMP`).bind(`bright_data_${today()}`, today()).run();
}
async function mark(db: D1Database, table: ArticleTable, id: string, status: string, complete = true) {
  await db.prepare(`UPDATE ${table} SET image_search_completed = ?, image_search_status = ?, image_status = ?, image_search_completed_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE image_search_completed_at END, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(complete ? 1 : 0, status, status, complete ? 1 : 0, id).run();
}
function collectBrightDataCandidates(value: unknown, query: string, output: ImageCandidate[] = []): ImageCandidate[] {
  if (typeof value === "string") {
    let text = value.replaceAll("\\/", "/");
    try { const parsed = JSON.parse(text); if (parsed !== value) return collectBrightDataCandidates(parsed, query, output); } catch { /* Bright Data may return HTML in a string field. */ }
    const urls = text.match(/https?:\/\/[^\s"'<>\\]+/gi) ?? [];
    for (const rawUrl of urls) {
      const imageUrl = rawUrl.replace(/[),.;]+$/, "");
      if (!/\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(imageUrl) || /(google|gstatic|googleusercontent)\./i.test(imageUrl)) continue;
      let sourceDomain = ""; try { sourceDomain = new URL(imageUrl).hostname; } catch { continue; }
      output.push({ title: query, imageUrl, thumbnailUrl: imageUrl, sourcePageUrl: imageUrl, sourceDomain, sourceName: "Bright Data", width: 0, height: 0, provider: "bright-data", providerPosition: output.length + 1 });
    }
    return output;
  }
  if (Array.isArray(value)) { for (const item of value) collectBrightDataCandidates(item, query, output); return output; }
  if (!value || typeof value !== "object") return output;
  const item = value as Record<string, unknown>;
  const imageUrl = [item.imageUrl, item.image_url, item.original, item.originalUrl, item.image].find((entry) => typeof entry === "string" && /^https:\/\//i.test(entry) && !/(google|gstatic|googleusercontent)\./i.test(entry)) as string | undefined;
  if (imageUrl) {
    let sourceDomain = ""; try { sourceDomain = new URL(imageUrl).hostname; } catch { sourceDomain = ""; }
    const sourcePageUrl = typeof item.sourcePageUrl === "string" ? item.sourcePageUrl : typeof item.contextLink === "string" ? item.contextLink : typeof item.pageUrl === "string" ? item.pageUrl : imageUrl;
    output.push({ title: typeof item.title === "string" ? item.title : query, imageUrl, thumbnailUrl: typeof item.thumbnail === "string" ? item.thumbnail : imageUrl, sourcePageUrl, sourceDomain, sourceName: "Bright Data", width: Number(item.width ?? item.image_width ?? 0), height: Number(item.height ?? item.image_height ?? 0), provider: "bright-data", providerPosition: output.length + 1 });
  }
  for (const child of Object.values(item)) collectBrightDataCandidates(child, query, output);
  return output;
}

async function searchBrightDataImages(env: PipelineEnv, query: string): Promise<ImageCandidate[]> {
  if (!env.BRIGHT_DATA_API_KEY) throw new Error("BRIGHT_DATA_NOT_CONFIGURED");
  const endpoint = env.BRIGHT_DATA_ENDPOINT ?? "https://api.brightdata.com/request";
  const response = await fetch(endpoint, { method: "POST", headers: { authorization: `Bearer ${env.BRIGHT_DATA_API_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ zone: env.BRIGHT_DATA_ZONE ?? "bobo_news_images", url: `https://www.google.com/search?tbm=isch&safe=active&q=${encodeURIComponent(query)}`, format: "json", data_format: "parsed" }), signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`BRIGHT_DATA_HTTP_${response.status}${body ? `: ${body.slice(0, 180)}` : ""}`);
  }
  const data = await response.json().catch(async () => ({ body: await response.text() }));
  return collectBrightDataCandidates(data, query).filter((candidate, index, all) => all.findIndex((item) => item.imageUrl === candidate.imageUrl) === index);
}

async function searchGoogleCseImages(env: PipelineEnv, query: string): Promise<ImageCandidate[]> {
  if (!env.GOOGLE_IMAGE_SEARCH_API_KEY || !env.GOOGLE_IMAGE_SEARCH_CX) throw new Error("GOOGLE_CSE_NOT_CONFIGURED");
  const endpoint = new URL("https://www.googleapis.com/customsearch/v1");
  endpoint.search = new URLSearchParams({
    key: env.GOOGLE_IMAGE_SEARCH_API_KEY,
    cx: env.GOOGLE_IMAGE_SEARCH_CX,
    q: query,
    searchType: "image",
    num: "10",
    gl: "fr",
    hl: "fr",
    safe: "active",
    imgSize: "large",
  }).toString();
  const response = await fetch(endpoint, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
  const payload = await response.json().catch(() => ({})) as {
    error?: { code?: number; message?: string };
    items?: Array<{ title?: string; link?: string; image?: { contextLink?: string; width?: number; height?: number }; displayLink?: string }>;
  };
  if (!response.ok) throw new Error(`GOOGLE_CSE_HTTP_${response.status}: ${payload.error?.message ?? "request failed"}`);
  return (payload.items ?? []).flatMap((item, index) => {
    if (!item.link || !/^https:\/\//i.test(item.link)) return [];
    let sourceDomain = "";
    try { sourceDomain = new URL(item.link).hostname; } catch { return []; }
    return [{
      title: item.title ?? query,
      imageUrl: item.link,
      thumbnailUrl: item.link,
      sourcePageUrl: item.image?.contextLink ?? item.link,
      sourceDomain,
      sourceName: item.displayLink ?? sourceDomain,
      width: Number(item.image?.width ?? 0),
      height: Number(item.image?.height ?? 0),
      provider: "google-cse" as const,
      providerPosition: index + 1,
    }];
  });
}

async function searchSerperImages(env: PipelineEnv, query: string): Promise<ImageCandidate[]> {
  if (!env.SERPER_API_KEY) throw new Error("SERPER_NOT_CONFIGURED");
  const response = await fetch("https://google.serper.dev/images", {
    method: "POST",
    headers: { "X-API-KEY": env.SERPER_API_KEY, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ q: query, gl: "fr", hl: "fr", num: 10 }),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await response.json().catch(() => ({})) as { message?: string; images?: Array<{ title?: string; imageUrl?: string; thumbnailUrl?: string; link?: string; source?: string; imageWidth?: number; imageHeight?: number }> };
  if (!response.ok) throw new Error(`SERPER_HTTP_${response.status}: ${payload.message ?? "request failed"}`);
  return (payload.images ?? []).flatMap((item, index) => {
    if (!item.imageUrl || !/^https:\/\//i.test(item.imageUrl)) return [];
    let sourceDomain = "";
    try { sourceDomain = new URL(item.imageUrl).hostname; } catch { return []; }
    return [{ title: item.title ?? query, imageUrl: item.imageUrl, thumbnailUrl: item.thumbnailUrl ?? item.imageUrl, sourcePageUrl: item.link ?? item.imageUrl, sourceDomain, sourceName: item.source ?? sourceDomain, width: Number(item.imageWidth ?? 0), height: Number(item.imageHeight ?? 0), provider: "google-cse" as const, providerPosition: index + 1 }];
  });
}

async function searchGooglePlaywrightImages(env: PipelineEnv, query: string): Promise<ImageCandidate[]> {
  if (!env.IMAGE_SCRAPER_SECRET) throw new Error("IMAGE_SCRAPER_NOT_CONFIGURED");
  const response = await fetch(env.IMAGE_SCRAPER_URL ?? "https://bobo-news.com/api/internal/image-search", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.IMAGE_SCRAPER_SECRET}`, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ query, maxResults: 12 }),
    signal: AbortSignal.timeout(45_000),
  });
  const payload = await response.json().catch(() => ({})) as { error?: string; candidates?: Array<{ url?: string; width?: number; height?: number; alt?: string; sourcePage?: string; provider?: "google-playwright" | "google-cse" }> };
  if (!response.ok) throw new Error(`GOOGLE_SCRAPER_HTTP_${response.status}: ${payload.error ?? "request failed"}`);
  return (payload.candidates ?? []).flatMap((item, index) => {
    if (!item.url || !/^https:\/\//i.test(item.url)) return [];
    let sourceDomain = "";
    try { sourceDomain = new URL(item.url).hostname; } catch { return []; }
    return [{ title: item.alt ?? query, imageUrl: item.url, thumbnailUrl: item.url, sourcePageUrl: item.sourcePage ?? item.url, sourceDomain, sourceName: sourceDomain, width: Number(item.width ?? 0), height: Number(item.height ?? 0), provider: item.provider === "google-cse" ? "google-cse" as const : "google-playwright" as const, providerPosition: index + 1 }];
  });
}

async function searchApifyImages(env: PipelineEnv, query: string, articleKey: string): Promise<ImageCandidate[]> {
  const tokens = [env.APIFY_API, env.APIFY_API_2].filter((token): token is string => Boolean(token));
  if (!tokens.length) throw new Error("APIFY_NOT_CONFIGURED");
  const actorId = env.APIFY_ACTOR_ID ?? "data_api/google-images-scraper-cheap";
  const start = Number(articleKey.replace(/\D/g, "").slice(-6) || 0) % tokens.length;
  let payload: unknown = [];
  let lastError = "APIFY_NO_RESULT";
  let requestSucceeded = false;

  for (let offset = 0; offset < tokens.length; offset += 1) {
    const token = tokens[(start + offset) % tokens.length];
    try {
      const runResponse = await fetch(`https://api.apify.com/v2/acts/${encodeURIComponent(actorId)}/runs?token=${encodeURIComponent(token)}&waitForFinish=120`, {
        method: "POST", headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify({ searchTerms: [query], maxImages: 20 }), signal: AbortSignal.timeout(125_000),
      });
      const runPayload = await runResponse.json().catch(() => ({})) as { data?: { defaultDatasetId?: string }; error?: { message?: string } };
      if (!runResponse.ok || !runPayload.data?.defaultDatasetId) {
        lastError = `APIFY_RUN_HTTP_${runResponse.status}: ${runPayload.error?.message ?? "dataset absent"}`;
        continue;
      }
      const datasetResponse = await fetch(`https://api.apify.com/v2/datasets/${encodeURIComponent(runPayload.data.defaultDatasetId)}/items?token=${encodeURIComponent(token)}&clean=true`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000) });
      payload = await datasetResponse.json().catch(() => ([]));
      if (!datasetResponse.ok) {
        lastError = `APIFY_DATASET_HTTP_${datasetResponse.status}`;
        continue;
      }
      requestSucceeded = true;
      break;
    } catch (error) {
      lastError = error instanceof Error ? error.message : "APIFY_REQUEST_FAILED";
    }
  }

  if (!requestSucceeded) {
    throw new Error(lastError);
  }

  const candidates: ImageCandidate[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) { for (const item of value) visit(item); return; }
    if (!value || typeof value !== "object") return;
    const item = value as Record<string, unknown>;
    const imageUrl = [item.imageLink, item.original, item.image, item.imageUrl, item.image_url, item.url]
      .find((entry) => typeof entry === "string" && /^https:\/\//i.test(entry)) as string | undefined;
    if (imageUrl) {
      let sourceDomain = "";
      try { sourceDomain = new URL(imageUrl).hostname; } catch { return; }
      const sourcePageUrl = typeof item.pageUrl === "string" ? item.pageUrl : typeof item.link === "string" ? item.link : typeof item.sourcePageUrl === "string" ? item.sourcePageUrl : imageUrl;
      candidates.push({
        title: typeof item.title === "string" ? item.title : query,
        imageUrl,
        thumbnailUrl: typeof item.previewLink === "string" ? item.previewLink : typeof item.thumbnail === "string" ? item.thumbnail : imageUrl,
        sourcePageUrl,
        sourceDomain,
        sourceName: typeof item.pageDomain === "string" ? item.pageDomain : typeof item.source === "string" ? item.source : sourceDomain,
        width: Number(item.pixelWidth ?? item.width ?? item.imageWidth ?? 0),
        height: Number(item.pixelHeight ?? item.height ?? item.imageHeight ?? 0),
        provider: "apify",
        providerPosition: candidates.length + 1,
      });
    }
    for (const [key, child] of Object.entries(item)) {
      if (!["original", "image", "imageUrl", "image_url", "url", "thumbnail"].includes(key)) visit(child);
    }
  };
  visit(payload);
  return candidates.filter((candidate, index, all) => all.findIndex((item) => item.imageUrl === candidate.imageUrl) === index).slice(0, 20);
}

async function searchOpenverseImages(query: string): Promise<ImageCandidate[]> {
  const endpoint = new URL("https://api.openverse.org/v1/images/");
  endpoint.searchParams.set("q", query.replace(/\s+-\S+/g, "").trim());
  endpoint.searchParams.set("page_size", "20");
  const response = await fetch(endpoint, { headers: { accept: "application/json", "user-agent": "BoboNewsImagePipeline/1.0" }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`OPENVERSE_HTTP_${response.status}`);
  const data = await response.json() as { results?: Array<{ id?: string; title?: string; url?: string; thumbnail?: string; width?: number; height?: number; foreign_landing_url?: string; creator?: string; license?: string }> };
  return (data.results ?? []).map((item, index): ImageCandidate | null => {
    if (!item.url || !/^https:\/\//i.test(item.url)) return null;
    let sourceDomain = "";
    try { sourceDomain = new URL(item.url).hostname; } catch { return null; }
    return { title: item.title ?? query, imageUrl: item.url, thumbnailUrl: item.thumbnail ?? item.url, sourcePageUrl: item.foreign_landing_url ?? item.url, sourceDomain, sourceName: "Openverse", width: Number(item.width ?? 0), height: Number(item.height ?? 0), provider: "openverse", providerPosition: index + 1, creator: item.creator, credit: item.creator ? `${item.creator} (${item.license ?? "Openverse"})` : item.license };
  }).filter((candidate): candidate is ImageCandidate => Boolean(candidate));
}

async function searchWikimediaImages(query: string): Promise<ImageCandidate[]> {
  const endpoint = new URL("https://commons.wikimedia.org/w/api.php");
  endpoint.search = new URLSearchParams({ action: "query", generator: "search", gsrsearch: query.replace(/\s+-\S+/g, "").trim(), gsrnamespace: "6", gsrlimit: "6", prop: "imageinfo", iiprop: "url|size|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|DateTimeOriginal", iiurlwidth: "1600", format: "json", origin: "*" }).toString();
  const response = await fetch(endpoint, { headers: { accept: "application/json", "user-agent": "BoboNewsImagePipeline/1.0" }, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`WIKIMEDIA_HTTP_${response.status}`);
  const data = await response.json() as { query?: { pages?: Record<string, { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string; width?: number; height?: number; extmetadata?: Record<string, { value?: string }> }> }> } };
  return Object.values(data.query?.pages ?? {}).map((item, index): ImageCandidate | null => {
    const info = item.imageinfo?.[0]; const imageUrl = info?.thumburl ?? info?.url;
    if (!imageUrl || !/^https:\/\//i.test(imageUrl) || !info?.width || !info?.height) return null;
    const fileName = (item.title ?? "").replace(/^File:/i, "");
    const artist = stripHtml(info.extmetadata?.Artist?.value);
    const license = stripHtml(info.extmetadata?.LicenseShortName?.value);
    const credit = [artist, "Wikimedia Commons"].filter(Boolean).join(" / ") + (license ? ` (${license})` : "");
    return { creator: artist || undefined, credit, title: fileName || query, imageUrl, thumbnailUrl: `https://commons.wikimedia.org/wiki/Special:Redirect/file/${encodeURIComponent(fileName)}`, sourcePageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent((item.title ?? "").replace(/ /g, "_"))}`, sourceDomain: "commons.wikimedia.org", sourceName: "Wikimedia Commons", width: Number(info.width), height: Number(info.height), provider: "wikimedia-commons", providerPosition: index + 1 };
  }).filter((candidate): candidate is ImageCandidate => Boolean(candidate));
}

function stripHtml(value?: string) {
  return (value ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim().slice(0, 120);
}

async function extractSourceArticleImage(sourceUrl: string, title: string): Promise<ImageCandidate | null> {
  try {
    const response = await fetch(sourceUrl, { redirect: "follow", headers: { accept: "text/html", "user-agent": "BoboNews/1.0 (https://bobo-news.com)" }, signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return null;
    const html = await response.text();
    const values: string[] = [];
    const metaPattern = /<meta[^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image|twitter:image:src)["'][^>]+content=["']([^"']+)["']/gi;
    for (const match of html.matchAll(metaPattern)) values.push(match[1]);
    const reverseMetaPattern = /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image|twitter:image:src)["']/gi;
    for (const match of html.matchAll(reverseMetaPattern)) values.push(match[1]);
    for (const script of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        const value = JSON.parse(script[1]) as any;
        const items = Array.isArray(value) ? value : [value, ...(Array.isArray(value?.["@graph"]) ? value["@graph"] : [])];
        for (const item of items) {
          const image = item?.image;
          if (typeof image === "string") values.push(image);
          else if (Array.isArray(image)) values.push(...image.filter((entry) => typeof entry === "string"));
          else if (image?.url) values.push(image.url);
        }
      } catch { /* invalid JSON-LD */ }
    }
    for (const value of values) {
      try {
        const imageUrl = new URL(value.replace(/&amp;/g, "&"), response.url).toString();
        if (!/^https:\/\//i.test(imageUrl) || isFromBlockedDomain(imageUrl)) continue;
        return { title, imageUrl, thumbnailUrl: imageUrl, sourcePageUrl: response.url, sourceDomain: new URL(imageUrl).hostname, sourceName: "Article source", width: 0, height: 0, provider: "article-source", providerPosition: 1 };
      } catch { continue; }
    }
  } catch { return null; }
  return null;
}

async function downloadAndConvertCandidate(images: ImagesBinding, candidate: ImageCandidate) {
  let lastError: unknown;
  for (const url of [...new Set([candidate.imageUrl, candidate.thumbnailUrl].filter(Boolean))]) {
    try { return await convertToWebp(images, await downloadImage(url)); }
    catch (error) { lastError = error; }
  }
  throw lastError instanceof Error ? lastError : new Error("IMAGE_DOWNLOAD_FAILED");
}

export async function resolveAndPersistArticleImage(env: PipelineEnv, article: ArticleInput, table: ArticleTable = "articles", options: { forceSearch?: boolean; requireApify?: boolean; provider?: "apify" | "openverse" } = {}) {
  const start = Date.now(); const id = String(article.id); const lockId = lockKey(table, id); const force = options.forceSearch === true;
  if (!force && (article.image_search_completed || article.image_url?.startsWith("/media/"))) return { status: "already-stored", imageUrl: article.image_url };
  if (article.featured_image_locked && article.featured_image_media_id) return { status: "locked", mediaId: article.featured_image_media_id };
  if (!(await acquireLock(env.DB, lockId))) return { status: "in_progress" };
  try {
    const current = await env.DB.prepare(`SELECT image_url, image_kind, featured_image_url, featured_image_media_id, featured_image_locked, image_search_completed, image_search_locked FROM ${table} WHERE id = ?`).bind(id).first<any>();
    if (!force && (current?.featured_image_locked || current?.image_search_locked)) return { status: "search_already_completed" };
    // En mode force, on conserve l'image actuelle jusqu'à la sélection et au
    // stockage réussis d'une nouvelle image. Une panne Apify ou une limite de
    // quota ne doit jamais rendre un article public sans visuel.
    if (force && !current?.image_url && !current?.featured_image_url) {
      const associationKey = lockKey(table, id);
      const previous = await env.DB.prepare(`
        SELECT am.media_id, ma.public_url_article, ma.original_provider, ma.credit
        FROM article_media am
        JOIN media_assets ma ON ma.id = am.media_id
        WHERE am.article_id = ? AND am.role = 'featured'
        LIMIT 1
      `).bind(associationKey).first<any>();
      if (previous?.public_url_article) {
        await env.DB.prepare(`
          UPDATE ${table}
          SET image_url = ?, featured_image_url = ?, featured_image_media_id = ?,
              image_credit = ?, image_source = ?, image_kind = 'specific',
              image_status = 'ready', updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).bind(previous.public_url_article, previous.public_url_article, previous.media_id, previous.credit ?? null, previous.original_provider ?? null, id).run();
      }
    }
    if (!force && (current?.featured_image_url || current?.featured_image_media_id || (current?.image_url?.startsWith("/media/") && !["fallback", "stock", "placeholder"].includes(current?.image_kind)))) { await mark(env.DB, table, id, "ready"); return { status: "already-stored", imageUrl: current?.featured_image_url ?? current?.image_url }; }
    const hasGoogleCse = Boolean(env.GOOGLE_IMAGE_SEARCH_API_KEY && env.GOOGLE_IMAGE_SEARCH_CX);
    const hasSerper = Boolean(env.SERPER_API_KEY);
    const hasScraper = Boolean(env.IMAGE_SCRAPER_SECRET);
    const forceOpenverse = options.provider === "openverse";
    const hasApify = !forceOpenverse && Boolean(env.APIFY_API || env.APIFY_API_2);
    if (options.requireApify && !hasApify) {
      const errorCode = "APIFY_NOT_CONFIGURED";
      await mark(env.DB, table, id, errorCode, true);
      log("image_provider_not_configured", { articleId: id, provider: "apify", required: true });
      return { status: "image-provider-not-configured", imageUrl: null, provider: "apify", errorCode };
    }
    const provider = hasApify ? "apify" : hasScraper ? "google-playwright" : hasSerper || hasGoogleCse ? "google-cse" : env.BRIGHT_DATA_API_KEY ? "bright-data" : "openverse";
    if (!env.MEDIA_BUCKET || !env.MEDIA_PUBLIC_URL || !env.IMAGES) { await mark(env.DB, table, id, "image-provider-not-configured", true); log("image_provider_not_configured", { articleId: id, provider }); return { status: "image-provider-not-configured", imageUrl: null, provider }; }
    const plan = generateImageSearchQuery({ ...article, summary: article.summary ?? undefined, excerpt: article.excerpt ?? undefined, category: article.category ?? undefined });
    const query = appendExcludedTerms(plan.primaryQuery, plan.excludedTerms);
    // Apify receives the article title itself so its first image result is tied
    // to the named subject, never to a broad category such as "France" or
    // "technology". Other providers keep the existing visual query strategy.
    const apifyQuery = appendExcludedTerms(buildApifyArticleQuery(article.title), plan.excludedTerms);
    const queries = forceOpenverse ? [] : [hasApify ? apifyQuery : query];
    const selectedQuery = queries[0] ?? query;
    await env.DB.prepare(`UPDATE ${table} SET image_query = ?, image_search_provider = ?, image_search_status = 'searching', image_status = 'searching', image_search_locked = 1, image_search_started_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(selectedQuery, provider, id).run();
    log("start", { articleId: id, title: article.title, provider, query: selectedQuery, requestCount: 1 });
    const storage = createMediaStorage(env.MEDIA_BUCKET, env.MEDIA_PUBLIC_URL);
    let selected: { mediaId: string; url: string; query: string; score: number; sourceUrl: string; sourcePage: string; provider: ImageCandidate["provider"]; sourceName: string; credit?: string } | null = null;
    let lastSearchError = "";
    let openverseAttempted = false;
    let alternateAttempted = false;
    // 1. Archives libres en priorité (Wikimedia Commons) : images documentées,
    //    créditées et jamais reprises d'un média concurrent.
    if (!forceOpenverse) {
      alternateAttempted = true;
      const archiveQueries = [...new Set([buildApifyArticleQuery(article.title), plan.entities.mainTopic].map((value) => value.replace(/\s+-\S+/g, "").trim()).filter(Boolean))].slice(0, 2);
      for (const rawQuery of archiveQueries) {
        if (selected) break;
        try {
          const candidates = await searchWikimediaImages(rawQuery);
          const ranked = candidates.map((candidate) => ({ candidate, score: scoreImageCandidate(candidate, rawQuery.split(/\s+/)) })).sort((a, b) => b.score - a.score).slice(0, 3);
          for (const { candidate, score } of ranked) {
            if (selected || (candidate.width > 0 && candidate.width < 500) || (candidate.height > 0 && candidate.height < 280) || isLikelyNonEditorialImage(candidate) || !meetsMinimumScore(score)) continue;
            try {
              await mark(env.DB, table, id, "downloading", false);
              const optimized = await downloadAndConvertCandidate(env.IMAGES!, candidate);
              const duplicate = await findDuplicateMedia(env.DB, optimized.sha256, candidate.imageUrl);
              if (duplicate && await isMediaAssignedToAnotherArticle(env.DB, duplicate.id, lockKey(table, id))) throw new Error("MEDIA_ALREADY_ASSIGNED_TO_ANOTHER_ARTICLE");
              const media = duplicate ?? await createMediaAsset(env.DB, storage!, optimized, candidate, rawQuery, article.category ?? "", article.title, id);
              selected = { mediaId: media.id, url: duplicate?.public_url_article ?? media.publicUrl, query: rawQuery, score, sourceUrl: candidate.imageUrl, sourcePage: candidate.sourcePageUrl, provider: candidate.provider, sourceName: candidate.sourceName, credit: candidate.credit };
              log("selected", { articleId: id, query: rawQuery, provider: candidate.provider, score, sourceUrl: candidate.imageUrl });
            } catch (error) { lastSearchError = String(error) || "WIKIMEDIA_CANDIDATE_REJECTED"; log("candidate_rejected", { articleId: id, provider: "wikimedia-commons", reason: lastSearchError }); }
          }
        } catch (error) { lastSearchError = String(error) || "WIKIMEDIA_SEARCH_FAILED"; log("search_failed", { articleId: id, query: rawQuery, provider: "wikimedia-commons", reason: lastSearchError }); }
      }
    }
    // 2. Recherche web (Google) en complément, sans aucun site de presse.
    for (const rawQuery of queries) {
      if (selected) break;
      const query = appendExcludedTerms(rawQuery, plan.excludedTerms);
      try {
        await usage(env.DB, "request_count"); const candidates = hasApify ? await searchApifyImages(env, query, id) : hasScraper ? await searchGooglePlaywrightImages(env, query) : hasSerper ? await searchSerperImages(env, query) : hasGoogleCse ? await searchGoogleCseImages(env, query) : await searchBrightDataImages(env, query); log("candidates", { articleId: id, query, count: candidates.length, provider, requestCount: 1 });
        const ranked = candidates.map((candidate) => ({ candidate, score: scoreImageCandidate(candidate, query.split(/\s+/)) })).sort((a, b) => b.score - a.score);
        for (const { candidate, score } of ranked) {
          if (selected || isFromBlockedDomain(candidate.imageUrl) || (candidate.sourceDomain && isBlockedDomain(candidate.sourceDomain)) || isLikelyNonEditorialImage(candidate) || (candidate.width > 0 && candidate.width < 500) || (candidate.height > 0 && candidate.height < 280) || !meetsMinimumScore(score)) continue;
          try {
            await mark(env.DB, table, id, "downloading", false); const optimized = await downloadAndConvertCandidate(env.IMAGES!, candidate); const duplicate = await findDuplicateMedia(env.DB, optimized.sha256, candidate.imageUrl);
            // Pendant le rattrapage Apify, une même source peut légitimement
            // être le meilleur résultat pour plusieurs articles. La contrainte
            // d'unicité reste utile aux providers normaux, mais ne doit pas
            // transformer les anciennes publications en échecs quand Apify
            // renvoie un média déjà stocké.
            if (duplicate && candidate.provider !== "openverse" && await isMediaAssignedToAnotherArticle(env.DB, duplicate.id, lockKey(table, id))) throw new Error("MEDIA_ALREADY_ASSIGNED_TO_ANOTHER_ARTICLE");
            const media = duplicate ?? await createMediaAsset(env.DB, storage!, optimized, candidate, query, article.category ?? "", article.title, id);
            selected = { mediaId: media.id, url: duplicate?.public_url_article ?? media.publicUrl, query, score, sourceUrl: candidate.imageUrl, sourcePage: candidate.sourcePageUrl, provider: candidate.provider, sourceName: candidate.sourceName }; log("selected", { articleId: id, query, provider: candidate.provider, score, sourceUrl: candidate.imageUrl });
          } catch (error) { log("candidate_rejected", { articleId: id, reason: error instanceof Error ? error.message : "unknown" }); }
        }
        if (selected) break;
      } catch (error) { await usage(env.DB, "failure_count"); const reason = error instanceof Error ? error.message : "unknown"; lastSearchError = reason; log("search_failed", { articleId: id, query, provider, reason, requestCount: 1 }); }
    }
    // Apify reste prioritaire, mais son quota ne doit pas laisser les articles
    // sans image : Openverse devient le relais lorsque l'appel Apify échoue.
    if (!selected) {
      openverseAttempted = true;
      await env.DB.prepare(`UPDATE ${table} SET image_search_provider = 'openverse' WHERE id = ?`).bind(id).run();
      // Openverse is a bounded relay: the Worker has a strict subrequest
      // budget, and each candidate may require download, image processing,
      // R2 verification and D1 checks. One query and three candidates are
      // enough to obtain a distinct editorial image without exhausting it.
      const openverseCategoryQueries: Record<string, string> = {
        france: "France",
        international: "international",
        tech: "technology",
        sport: "sports",
        politique: "politics",
        science: "science",
        culture: "culture",
      };
      const openverseCategory = openverseCategoryQueries[String(article.category ?? "news").trim().toLowerCase()] ?? "news";
      const openverseQueries = [...new Set([
        plan.entities.mainTopic,
        plan.broadVisualQuery,
        openverseCategory,
      ].map((value) => value.trim()).filter(Boolean))].slice(0, 3);
      for (const rawQuery of openverseQueries) {
        try {
          const candidates = await searchOpenverseImages(rawQuery);
          const ranked = candidates.map((candidate) => ({ candidate, score: scoreImageCandidate(candidate, rawQuery.split(/\s+/)) })).sort((a, b) => b.score - a.score).slice(0, 5);
          for (const { candidate, score } of ranked) {
            // Le repli catégoriel privilégie une image éditoriale exploitable
            // plutôt que l'absence d'image ; les domaines bloqués et les petites
            // dimensions restent toujours exclus.
            if (selected || (candidate.width > 0 && candidate.width < 500) || (candidate.height > 0 && candidate.height < 280) || isFromBlockedDomain(candidate.imageUrl) || score < 0) continue;
            try {
              await mark(env.DB, table, id, "downloading", false);
              const optimized = await downloadAndConvertCandidate(env.IMAGES!, candidate);
              const duplicate = await findDuplicateMedia(env.DB, optimized.sha256, candidate.imageUrl);
              if (duplicate && candidate.provider !== "openverse" && await isMediaAssignedToAnotherArticle(env.DB, duplicate.id, lockKey(table, id))) throw new Error("MEDIA_ALREADY_ASSIGNED_TO_ANOTHER_ARTICLE");
              const media = duplicate ?? await createMediaAsset(env.DB, storage!, optimized, candidate, rawQuery, article.category ?? "", article.title, id);
              selected = { mediaId: media.id, url: duplicate?.public_url_article ?? media.publicUrl, query: rawQuery, score, sourceUrl: candidate.imageUrl, sourcePage: candidate.sourcePageUrl, provider: candidate.provider, sourceName: candidate.sourceName, credit: candidate.credit };
              log("selected", { articleId: id, query: rawQuery, provider: candidate.provider, score, sourceUrl: candidate.imageUrl });
            } catch (error) { lastSearchError = String(error) || "OPENVERSE_CANDIDATE_REJECTED"; log("candidate_rejected", { articleId: id, provider: "openverse", reason: lastSearchError }); }
          }
          if (selected) break;
        } catch (error) { lastSearchError = String(error) || "OPENVERSE_SEARCH_FAILED"; log("search_failed", { articleId: id, query: rawQuery, provider: "openverse", reason: lastSearchError }); }
      }
    }
    if (!selected) {
      const status = "failed";
      if (table === "articles") await env.DB.prepare("UPDATE articles SET failure_code = ?, failure_message = ?, image_search_provider = ? WHERE id = ?").bind(lastSearchError || status.toUpperCase(), lastSearchError || status, provider, id).run();
      else await env.DB.prepare("UPDATE article_drafts SET image_search_provider = ? WHERE id = ?").bind(provider, id).run();
      await mark(env.DB, table, id, status, true);
      return { status, imageUrl: null, provider, errorCode: lastSearchError || status };
    }
    await usage(env.DB, "success_count"); await assignMediaToArticle(env.DB, table, id, selected.mediaId, selected.url, article.title, selected.sourceName, selected.query, false, selected.credit); await env.DB.prepare(`UPDATE ${table} SET image_source_url = ?, image_source_page = ?, image_query = ?, image_search_provider = ? WHERE id = ?`).bind(selected.sourceUrl, selected.sourcePage, selected.query, selected.provider, id).run(); await mark(env.DB, table, id, "ready", true);
    log("complete", { articleId: id, query: selected.query, provider: selected.provider, score: selected.score, stored: selected.url, durationMs: Date.now() - start, status: "ready" }); return { status: "external", mediaId: selected.mediaId, imageUrl: selected.url, provider: selected.provider };
  } finally { await releaseLock(env.DB, lockId); }
}
