import { recordPipelineEvent } from "../cache/d1-budget";
import { readStoredPhoto } from "./stored-photo";
import { hasReusableLicense } from "./photo-rights";
import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { convertToWebp, downloadImage } from "./remote-image";
import { createMediaStorage } from "./media-storage";
import { assignMediaToArticle, createMediaAsset, findDuplicateMedia, isMediaAssignedToAnotherArticle } from "./media-library";
import { appendExcludedTerms, cleanArticleTitleForImageSearch, generateImageSearchQuery } from "./image-query-generator";
import type { ArticleEntities } from "./image-query-generator";
import { isFromBlockedDomain, isPressDomain, isStockOrSocialDomain, scoreImageCandidate } from "./image-search";
import { reviewPhoto } from "./photo-review";
import { EDITORIAL_VISUAL_PROVIDER, assignEditorialVisual } from "./editorial-visual";
import { AI_ILLUSTRATION_PROVIDER, diplomaticScene, assignAiIllustration } from "./ai-illustration";
import type { AiBinding } from "../content/workers-ai";
import { GEMINI_ILLUSTRATION_PROVIDER, type IllustrationEnv } from "./illustration/config";
import { illustrateArticle, photoPlanOf, savePrevious, illustrationMatchesText } from "./illustration/orchestrator";
import type { ImageCandidate } from "./media-types";

type PipelineEnv = IllustrationEnv & {
  DB: D1Database; MEDIA_BUCKET?: R2Bucket; IMAGES?: ImagesBinding; MEDIA_PUBLIC_URL?: string; PEXELS_API_KEY?: string;
  AI?: AiBinding; WORKERS_AI_DAILY_NEURONS?: string; OPENROUTER_API_KEY?: string;
  IMAGE_SEARCH_DAILY_LIMIT?: string;
  BRIGHT_DATA_API_KEY?: string; BRIGHT_DATA_ZONE?: string; BRIGHT_DATA_ENDPOINT?: string;
  APIFY_API?: string; APIFY_API_2?: string; APIFY_ACTOR_ID?: string;
  GOOGLE_IMAGE_SEARCH_API_KEY?: string; GOOGLE_IMAGE_SEARCH_CX?: string;
  SERPER_API_KEY?: string;
  /** "google" (défaut) : uniquement des photos Google Images ; "licensed" : archives libres de droits. */
  IMAGE_SOURCE_MODE?: string;
  IMAGE_SCRAPER_SECRET?: string; IMAGE_SCRAPER_URL?: string;
  PUBLIC_SITE_URL?: string;
  /** "v5" (défaut) ou "legacy" : voir photo-engine.ts. */
  PHOTO_ENGINE?: string;
  /** "on" pour revenir au visuel typographique quand aucune photo n'est trouvée (désactivé : IMAGE_PENDING). */
  PHOTO_EDITORIAL_FALLBACK?: string;
  /** "off" désactive l'illustration générée par IA (sujets abstraits seulement). */
  AI_ILLUSTRATION?: string;
};
type ArticleTable = "articles" | "article_drafts";
type ArticleInput = { id: string; title: string; summary?: string | null; excerpt?: string | null; category?: string | null; tags?: string[]; source_url?: string | null; sourceUrl?: string | null; image_url?: string | null; image_alt?: string | null; featured_image_media_id?: string | null; featured_image_locked?: number | null; image_search_completed?: number | null; content?: string | null; published_at?: string | null };
function today() { return new Date().toISOString().slice(0, 10); }
function log(event: string, fields: Record<string, unknown>) { console.log(JSON.stringify({ event: "IMAGE_PIPELINE", action: event, timestamp: new Date().toISOString(), ...fields })); }
function lockKey(table: ArticleTable, id: string) { return table === "articles" ? id : `draft:${id}`; }

export async function acquireLock(db: D1Database, articleId: string) {
  const expires = new Date(Date.now() + 10 * 60_000).toISOString();
  const result = await db.prepare("INSERT INTO image_processing_locks (article_id, expires_at) VALUES (?, ?) ON CONFLICT(article_id) DO UPDATE SET locked_at=CURRENT_TIMESTAMP, expires_at=excluded.expires_at WHERE datetime(image_processing_locks.expires_at) <= CURRENT_TIMESTAMP").bind(articleId, expires).run();
  return (result.meta.changes ?? 0) > 0;
}
/** Restore only formerly published rows quarantined solely for their photo. */
async function restorePublished(db: D1Database, table: ArticleTable, id: string) {
  await db.prepare(`UPDATE ${table} SET status = 'published', publication_blocked_reason = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'draft' AND published_at IS NOT NULL AND image_url IS NOT NULL AND (publication_blocked_reason LIKE 'PHOTO_%') AND length(trim(content)) >= 5000`).bind(id).run();
}
/** Image trouvée : l'article dépublié pour sa photo revient en ligne, puis le motif est levé. Dans cet ordre : c'est le motif qui le désigne. */
async function photoSettled(db: D1Database, table: ArticleTable, id: string) {
  await restorePublished(db, table, id);
  await db.prepare(`UPDATE ${table} SET publication_blocked_reason = NULL WHERE id = ? AND publication_blocked_reason LIKE 'PHOTO_%'`).bind(id).run();
}
export async function extendLock(db: D1Database, articleId: string) {
  await db.prepare("UPDATE image_processing_locks SET expires_at = ? WHERE article_id = ?").bind(new Date(Date.now() + 10 * 60_000).toISOString(), articleId).run();
}
export async function releaseLock(db: D1Database, articleId: string) { await db.prepare("DELETE FROM image_processing_locks WHERE article_id = ?").bind(articleId).run(); }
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

/**
 * Google Images via le premier fournisseur configuré qui répond : Serper
 * (rapide), Google CSE, Apify, scraper interne puis Bright Data. Un quota
 * épuisé chez l'un ne doit jamais faire retomber sur des images génériques.
 */
async function searchGoogleImages(env: PipelineEnv, query: string, articleKey: string): Promise<ImageCandidate[]> {
  const providers: Array<[boolean, () => Promise<ImageCandidate[]>, string]> = [
    [Boolean(env.SERPER_API_KEY), () => searchSerperImages(env, query), "serper"],
    [Boolean(env.GOOGLE_IMAGE_SEARCH_API_KEY && env.GOOGLE_IMAGE_SEARCH_CX), () => searchGoogleCseImages(env, query), "google-cse"],
    [Boolean(env.APIFY_API || env.APIFY_API_2), () => searchApifyImages(env, query, articleKey), "apify"],
    [Boolean(env.IMAGE_SCRAPER_SECRET), () => searchGooglePlaywrightImages(env, query), "scraper"],
    [Boolean(env.BRIGHT_DATA_API_KEY), () => searchBrightDataImages(env, query), "bright-data"],
  ];
  const errors: string[] = [];
  const exhausted = await exhaustedGoogleProviders(env.DB);
  for (const [configured, search, name] of providers) {
    if (!configured || exhausted.has(name)) continue;
    try {
      const candidates = await search();
      if (candidates.length) return candidates;
      errors.push(`${name}: NO_RESULT`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${name}: ${message.slice(0, 80)}`);
      // Quota, credits epuises ou cle refusee : on n'y revient pas avant le lendemain.
      if (/credit|quota|429|402|401|403|limit|insufficient|payment|unauthori|invalid token|does not have the access/i.test(message)) await markGoogleProviderExhausted(env.DB, name);
    }
  }
  throw new Error(errors.length ? errors.join(" ; ").slice(0, 300) : "GOOGLE_IMAGES_NOT_CONFIGURED");
}

async function searchOpenverseImages(query: string): Promise<ImageCandidate[]> {
  const endpoint = new URL("https://api.openverse.org/v1/images/");
  endpoint.searchParams.set("q", query.replace(/\s+-\S+/g, "").trim());
  endpoint.searchParams.set("page_size", "20");
  const response = await fetch(endpoint, { headers: { accept: "application/json", "user-agent": "BoboNewsImagePipeline/1.0" }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`OPENVERSE_HTTP_${response.status}`);
  const data = await response.json() as { results?: Array<{ id?: string; title?: string; url?: string; thumbnail?: string; width?: number; height?: number; foreign_landing_url?: string; creator?: string; license?: string; license_url?: string }> };
  return (data.results ?? []).map((item, index): ImageCandidate | null => {
    if (!item.url || !/^https:\/\//i.test(item.url)) return null;
    let sourceDomain = "";
    try { sourceDomain = new URL(item.url).hostname; } catch { return null; }
    return { title: item.title ?? query, imageUrl: item.url, thumbnailUrl: item.thumbnail ?? item.url, sourcePageUrl: item.foreign_landing_url ?? item.url, sourceDomain, sourceName: "Openverse", width: Number(item.width ?? 0), height: Number(item.height ?? 0), provider: "openverse", providerPosition: index + 1, creator: item.creator, license: item.license, licenseUrl: item.license_url, copyrightNotice: [item.license, item.license_url, item.foreign_landing_url].filter(Boolean).join(" | "), credit: item.creator ? `${item.creator} (${item.license ?? "Openverse"})` : item.license };
  }).filter((candidate): candidate is ImageCandidate => Boolean(candidate));
}

async function searchWikimediaImages(query: string): Promise<ImageCandidate[]> {
  const endpoint = new URL("https://commons.wikimedia.org/w/api.php");
  endpoint.search = new URLSearchParams({ action: "query", generator: "search", gsrsearch: query.replace(/\s+-\S+/g, "").trim(), gsrnamespace: "6", gsrlimit: "6", prop: "imageinfo", iiprop: "url|size|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|DateTimeOriginal", iiurlwidth: "1600", format: "json", origin: "*" }).toString();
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
    return { creator: artist || undefined, license, licenseUrl: stripHtml(info.extmetadata?.LicenseUrl?.value).replace(/^http:/, "https:").replace(/^\/\//, "https://"), copyrightNotice: [license, stripHtml(info.extmetadata?.LicenseUrl?.value)].filter(Boolean).join(" | "), credit, title: fileName || query, imageUrl, thumbnailUrl: `https://commons.wikimedia.org/wiki/Special:Redirect/file/${encodeURIComponent(fileName)}`, sourcePageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent((item.title ?? "").replace(/ /g, "_"))}`, sourceDomain: "commons.wikimedia.org", sourceName: "Wikimedia Commons", width: Number(info.width), height: Number(info.height), provider: "wikimedia-commons", providerPosition: index + 1 };
  }).filter((candidate): candidate is ImageCandidate => Boolean(candidate));
}

/**
 * Photo principale des pages Wikipedia (fr) liees au sujet : portrait d'une
 * personnalite, vue d'un lieu, d'un batiment ou d'un evenement. Gratuit,
 * sous licence libre, avec auteur et licence recuperes sur Wikimedia Commons.
 */
async function searchWikipediaLeadImages(query: string): Promise<ImageCandidate[]> {
  const search = new URL("https://fr.wikipedia.org/w/api.php");
  search.search = new URLSearchParams({ action: "query", generator: "search", gsrsearch: query.replace(/\s+-\S+/g, "").trim(), gsrlimit: "4", prop: "pageimages", piprop: "name", format: "json", origin: "*" }).toString();
  const response = await fetch(search, { headers: { accept: "application/json", "user-agent": "BoboNewsImagePipeline/1.0 (https://bobo-news.com)" }, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`WIKIPEDIA_HTTP_${response.status}`);
  const data = await response.json() as { query?: { pages?: Record<string, { title?: string; index?: number; pageimage?: string }> } };
  const pages = Object.values(data.query?.pages ?? {}).filter((page) => page.pageimage && !/\.svg$/i.test(page.pageimage)).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  if (!pages.length) return [];
  const files = new URL("https://commons.wikimedia.org/w/api.php");
  files.search = new URLSearchParams({ action: "query", titles: pages.map((page) => `File:${page.pageimage}`).join("|"), prop: "imageinfo", iiprop: "url|size|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl", iiurlwidth: "1600", format: "json", origin: "*" }).toString();
  const infoResponse = await fetch(files, { headers: { accept: "application/json", "user-agent": "BoboNewsImagePipeline/1.0 (https://bobo-news.com)" }, signal: AbortSignal.timeout(10_000) });
  if (!infoResponse.ok) throw new Error(`WIKIMEDIA_HTTP_${infoResponse.status}`);
  const infoData = await infoResponse.json() as { query?: { normalized?: Array<{ from: string; to: string }>; pages?: Record<string, { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string; thumbwidth?: number; thumbheight?: number; width?: number; height?: number; descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }> }> } };
  const byFile = new Map(Object.values(infoData.query?.pages ?? {}).map((page) => [(page.title ?? "").replace(/^(File|Fichier):/i, "").replace(/_/g, " "), page]));
  return pages.map((page, index): ImageCandidate | null => {
    const file = byFile.get((page.pageimage ?? "").replace(/_/g, " "));
    const info = file?.imageinfo?.[0];
    const imageUrl = info?.thumburl ?? info?.url;
    if (!imageUrl || !/^https:\/\//i.test(imageUrl) || !info?.width || !info?.height) return null;
    const artist = stripHtml(info.extmetadata?.Artist?.value);
    const license = stripHtml(info.extmetadata?.LicenseShortName?.value);
    const credit = [artist, "Wikimedia Commons"].filter(Boolean).join(" / ") + (license ? ` (${license})` : "");
    return { creator: artist || undefined, license, licenseUrl: stripHtml(info.extmetadata?.LicenseUrl?.value).replace(/^http:/, "https:").replace(/^\/\//, "https://"), copyrightNotice: [license, stripHtml(info.extmetadata?.LicenseUrl?.value)].filter(Boolean).join(" | "), credit, title: `${page.title ?? query} ${page.pageimage ?? ""}`, imageUrl, thumbnailUrl: info.url ?? imageUrl, sourcePageUrl: info.descriptionurl ?? `https://fr.wikipedia.org/wiki/${encodeURIComponent((page.title ?? "").replace(/ /g, "_"))}`, sourceDomain: "commons.wikimedia.org", sourceName: "Wikipedia", width: Number(info.width), height: Number(info.height), provider: "wikimedia-commons", providerPosition: index + 1 };
  }).filter((candidate): candidate is ImageCandidate => Boolean(candidate));
}

function stripHtml(value?: string) {
  return (value ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim().slice(0, 120);
}

/**
 * Licence Creative Commons déclarée par la page source (<link|a rel="license">).
 * Sans déclaration explicite, la photo d'un média n'est jamais réutilisée.
 */
export function declaredCreativeCommons(html: string): { license: string; licenseUrl: string; creator?: string } | null {
  const match = html.match(/<(?:link|a)\b[^>]*rel=["'][^"']*\blicense\b[^"']*["'][^>]*href=["'](https?:\/\/(?:www\.)?creativecommons\.org\/[^"']+)["']/i)
    ?? html.match(/<(?:link|a)\b[^>]*href=["'](https?:\/\/(?:www\.)?creativecommons\.org\/[^"']+)["'][^>]*rel=["'][^"']*\blicense\b/i);
  if (!match) return null;
  const licenseUrl = match[1].replace(/^http:/, "https:").replace(/\/?$/, "/");
  const path = new URL(licenseUrl).pathname;
  const cc = path.match(/^\/licenses\/(by(?:-sa)?|by-nc[a-z-]*|by-nd[a-z-]*)\/([1-4]\.0)\//);
  const pd = path.match(/^\/publicdomain\/(zero|mark)\/1\.0\//);
  const license = cc ? `cc-${cc[1]}-${cc[2]}` : pd ? (pd[1] === "zero" ? "cc0" : "pdm") : "";
  if (!license) return null;
  const author = html.match(/<meta[^>]+name=["']author["'][^>]+content=["']([^"']{2,80})["']/i)?.[1]?.trim();
  return { license, licenseUrl, creator: author };
}

async function searchPexelsImages(apiKey: string, query: string): Promise<ImageCandidate[]> {
  const endpoint = new URL("https://api.pexels.com/v1/search");
  endpoint.searchParams.set("query", query);
  endpoint.searchParams.set("orientation", "landscape");
  endpoint.searchParams.set("per_page", "15");
  const response = await fetch(endpoint, { headers: { authorization: apiKey }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`PEXELS_HTTP_${response.status}`);
  const payload = await response.json() as { photos?: Array<{ url?: string; alt?: string; photographer?: string; width?: number; height?: number; src?: { original?: string; large2x?: string } }> };
  return (payload.photos ?? []).flatMap((photo, index) => {
    const imageUrl = photo.src?.large2x ?? photo.src?.original;
    if (!imageUrl || !photo.url || !photo.photographer) return [];
    return [{ title: photo.alt || query, imageUrl, thumbnailUrl: imageUrl, sourcePageUrl: photo.url, sourceDomain: "pexels.com", sourceName: "Pexels", width: Number(photo.width ?? 0), height: Number(photo.height ?? 0), provider: "pexels" as const, providerPosition: index + 1, creator: photo.photographer, license: "pexels", licenseUrl: "https://www.pexels.com/license/", copyrightNotice: `Licence Pexels | https://www.pexels.com/license/ | ${photo.url}`, credit: `${photo.photographer} / Pexels` }];
  });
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
        if (!/^https:\/\//i.test(imageUrl) || isStockOrSocialDomain(new URL(imageUrl).hostname)) continue;
        const licence = declaredCreativeCommons(html);
        return { title, imageUrl, thumbnailUrl: imageUrl, sourcePageUrl: response.url, sourceDomain: new URL(imageUrl).hostname, sourceName: "Article source", width: 0, height: 0, provider: "article-source", providerPosition: 1,
          ...(licence ? { license: licence.license, licenseUrl: licence.licenseUrl, creator: licence.creator, copyrightNotice: [licence.license, licence.licenseUrl, response.url].join(" | "), credit: licence.creator ? `${licence.creator} (${licence.license.toUpperCase()})` : undefined } : {}) };
      } catch { continue; }
    }
  } catch { return null; }
  return null;
}

async function downloadAndConvertCandidate(images: ImagesBinding, candidate: ImageCandidate) {
  let lastError: unknown;
  for (const url of [...new Set([candidate.imageUrl, candidate.thumbnailUrl].filter(Boolean))]) {
    try {
      const original = await downloadImage(url);
      const stream = new Response(original.bytes).body!;
      const info = await images.info(stream);
      if (!("width" in info) || info.width < 1200 || info.height < 675) throw new Error("PHOTO_ORIGINAL_NOT_HD");
      return await convertToWebp(images, original);
    }
    catch (error) { lastError = error; }
  }
  throw lastError instanceof Error ? lastError : new Error("IMAGE_DOWNLOAD_FAILED");
}

/** Résultat de chaque recherche d'image compté (taux de réussite affiché dans Mission Control). */
export async function resolveAndPersistArticleImage(env: PipelineEnv, article: ArticleInput, table: ArticleTable = "articles", options: { forceSearch?: boolean; requireApify?: boolean; provider?: "apify" | "openverse"; purpose?: ImageSearchPurpose } = {}) {
  try {
    const result = await resolveAndPersistArticleImageInner(env, article, table, options);
    recordPipelineEvent(`image_${String((result as { status?: string } | undefined)?.status ?? "unknown")}`);
    return result;
  } catch (error) {
    recordPipelineEvent("image_error");
    throw error;
  }
}

const imageLocked = async (db: D1Database, table: ArticleTable, id: string) => Boolean((await db.prepare(`SELECT featured_image_locked AS n FROM ${table} WHERE id = ?`).bind(id).first<{ n: number | null }>())?.n);

async function resolveAndPersistArticleImageInner(env: PipelineEnv, article: ArticleInput, table: ArticleTable = "articles", options: { forceSearch?: boolean; requireApify?: boolean; provider?: "apify" | "openverse"; purpose?: ImageSearchPurpose } = {}) {
  const start = Date.now(); const id = String(article.id); const lockId = lockKey(table, id); const force = options.forceSearch === true;
  if (!force && (article.image_search_completed || article.image_url?.startsWith("/media/"))) return { status: "already-stored", imageUrl: article.image_url };
  if (!force && article.featured_image_locked && article.featured_image_media_id) return { status: "locked", mediaId: article.featured_image_media_id };
  if (!(await acquireLock(env.DB, lockId))) return { status: "in_progress" };
  try {
    const current = await env.DB.prepare(`SELECT image_url, image_kind, featured_image_url, featured_image_media_id, featured_image_locked, image_search_completed, image_search_locked, status FROM ${table} WHERE id = ?`).bind(id).first<any>();
    if (!force && (current?.featured_image_locked || current?.image_search_locked)) return { status: "search_already_completed" };
    // Même demandé explicitement, un remplacement exige de déverrouiller d'abord.
    if (current?.featured_image_locked) return { status: "locked", imageUrl: current.image_url as string | null };
    let currentRejected = false;
    // Image d'un article en ligne avant tout changement : toujours récupérable depuis l'administration.
    const before = table === "article_drafts" && current?.status === "published" ? await env.DB.prepare("SELECT * FROM article_drafts WHERE id = ?").bind(id).first<Record<string, unknown>>() : null;
    const asset = current?.featured_image_media_id ? await env.DB.prepare("SELECT rights_status, width, height, copyright_notice, original_provider, original_result_id FROM media_assets WHERE id = ?").bind(current.featured_image_media_id).first<{ rights_status: string; width: number; height: number; copyright_notice: string; original_provider: string; original_result_id: string | null }>() : null;
    // Unknown rights must start a licensed replacement search, not get stuck
    // auditing a legacy file that cannot establish permission in the first place.
    // Le visuel éditorial maison n'est pas une photo : on ne l'audite pas (le
    // relecteur visuel le refuserait et dépublierait l'article), on cherche
    // directement une vraie photo pour le remplacer.
    const isEditorialVisual = asset?.original_provider === EDITORIAL_VISUAL_PROVIDER;
    // Illustration déjà validée par les deux contrôleurs : « PHOTO_NOT_DOCUMENTARY »
    // du relecteur de photos ne s'y applique pas.
    // Brouillon réécrit depuis : son image ne correspond peut-être plus, elle est refaite.
    const staleIllustration = asset?.original_provider === GEMINI_ILLUSTRATION_PROVIDER && current?.status !== "published" && !(await illustrationMatchesText(env.DB, table, id, asset.original_result_id));
    if (asset?.original_provider === GEMINI_ILLUSTRATION_PROVIDER && !staleIllustration && asset.rights_status === "authorized" && current?.image_url) {
      await mark(env.DB, table, id, "ready", true);
      return { status: "kept", imageUrl: current.image_url as string, provider: GEMINI_ILLUSTRATION_PROVIDER };
    }
    if (force && !isEditorialVisual && !staleIllustration && asset?.rights_status === "authorized" && (current?.image_url || current?.featured_image_url)) {
      const existing = String(current?.image_url || current?.featured_image_url);
      try {
        const url = existing.startsWith("/media/") ? new URL(existing, env.MEDIA_PUBLIC_URL ?? env.PUBLIC_SITE_URL).toString() : existing;
        const image = await readStoredPhoto(env.MEDIA_BUCKET, env.MEDIA_PUBLIC_URL, url) ?? await downloadImage(url);
        const dimensions = env.IMAGES ? await env.IMAGES.info(new Response(image.bytes).body!) : null;
        const review = await reviewPhoto(env, image, article);
        if (review.accepted && dimensions && "width" in dimensions && dimensions.width >= 1200 && dimensions.height >= 675 && asset?.rights_status === "authorized" && asset.width >= 1200 && asset.height >= 675 && asset.copyright_notice) {
          await mark(env.DB, table, id, "ready", true);
          await setImageStrategy(env.DB, table, id, "v4", "Photo existante validée visuellement");
          return { status: "kept", imageUrl: existing, provider: "visual-review" };
        }
        if (review.unavailable) {
          await mark(env.DB, table, id, "review-pending", false);
          await setImageStrategy(env.DB, table, id, "v4-retry", review.reason);
          return { status: "review-pending", imageUrl: existing, provider: "visual-review", errorCode: review.reason };
        }
        if (review.accepted) {
          // A visual review cannot prove reuse rights or original resolution.
          await setImageStrategy(env.DB, table, id, "v4-retry", "PHOTO_RIGHTS_OR_HD_UNVERIFIED");
        } else {
        // Quarantine a positively rejected image immediately. Preserve its media asset for audit.
        const quarantined = await env.DB.prepare(`UPDATE ${table} SET image_url = NULL, featured_image_url = NULL, featured_image_media_id = NULL, image_kind = NULL, image_search_completed = 0, image_search_locked = 0, image_status = 'rejected', status = CASE WHEN status = 'published' THEN 'draft' ELSE status END, publication_blocked_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND COALESCE(featured_image_locked, 0) = 0`).bind(review.reason, id).run();
        if (quarantined.meta?.changes === 0) return { status: "locked", imageUrl: existing };
        currentRejected = true;
        }
      } catch (error) {
        // A missing/unreadable old file must not prevent a replacement search.
        const reason = error instanceof Error ? error.message : "unknown";
        await setImageStrategy(env.DB, table, id, "v4-retry", `PHOTO_AUDIT_UNAVAILABLE: ${reason.slice(0, 160)}`);
      }
    }
    if (!force && (current?.featured_image_url || current?.featured_image_media_id || (current?.image_url?.startsWith("/media/") && !["fallback", "stock", "placeholder"].includes(current?.image_kind)))) { await mark(env.DB, table, id, "ready"); return { status: "already-stored", imageUrl: current?.featured_image_url ?? current?.image_url }; }
    const trace: string[] = [];
    let photoSearched = false;
    // 1. Vraie photo libre de droits (événement, archive, contexte), choisie d'après la lecture de l'article.
    if (table === "article_drafts" && !options.requireApify && env.IMAGES && env.MEDIA_BUCKET && env.MEDIA_PUBLIC_URL) {
      try {
        const plan = await photoPlanOf(env, table, id, current?.status === "published");
        if (plan) {
          photoSearched = true;
          const engine = await import("./photo-retrofit");
          const { found, technical } = await engine.findPlannedPhoto(env as any, { id, title: article.title, excerpt: article.excerpt ?? article.summary ?? null, content: article.content ?? null, category: article.category ?? null, published_at: article.published_at ?? null }, plan, trace);
          await extendLock(env.DB, lockId);
          // Article en ligne et catalogues en panne : on garde son image et on revient, sans payer d'image IA.
          if (!found && technical && before?.image_url && !currentRejected) {
            await mark(env.DB, table, id, "ready", true);
            await setImageStrategy(env.DB, table, id, "v4-retry", trace.join(" | "));
            return { status: "kept", imageUrl: String(before.image_url), provider: "catalogue-indisponible" };
          }
          if (found) {
            if (await imageLocked(env.DB, table, id)) return { status: "locked" };
            const stored = await engine.storeFoundPhoto(env as any, id, article.category, found);
            const fields = engine.photoFields(found.candidate, stored);
            const saved = await env.DB.prepare(`UPDATE ${table} SET ${Object.keys(fields).map((key) => `${key} = ?`).join(", ")} WHERE id = ? AND COALESCE(featured_image_locked, 0) = 0`).bind(...Object.values(fields), id).run();
            if (saved.meta?.changes === 0) return { status: "locked" };
            if (before?.image_url) await savePrevious(env.DB, Number(id), before, stored.publicUrl).run();
            await photoSettled(env.DB, table, id);
            await setImageStrategy(env.DB, table, id, "v4", trace.join(" | "));
            log("complete", { articleId: id, provider: found.candidate.provider, tier: found.candidate.tier, stored: stored.publicUrl, durationMs: Date.now() - start, status: "ready" });
            return { status: "external", mediaId: stored.mediaId, imageUrl: stored.publicUrl, provider: found.candidate.provider };
          }
        }
      } catch (error) { trace.push(`photo libre : ${String((error as Error)?.message ?? error).slice(0, 80)}`); }
    }
    // 2. À défaut, illustration propre à l'article (Gemini), notée ≥ 95/100 par un contrôle indépendant.
    if (options.provider !== "openverse" && !options.requireApify) {
      const illustration = await illustrateArticle(env, table, id, trace, { backfill: current?.status === "published", renewLock: () => extendLock(env.DB, lockId) });
      if (illustration.status === "accepted") {
        await setImageStrategy(env.DB, table, id, "v4", trace.join(" | "));
        await photoSettled(env.DB, table, id);
        log("complete", { articleId: id, provider: GEMINI_ILLUSTRATION_PROVIDER, score: illustration.score, stored: illustration.publicUrl, durationMs: Date.now() - start, status: "generated" });
        return { status: "generated", mediaId: illustration.mediaId, imageUrl: illustration.publicUrl, provider: GEMINI_ILLUSTRATION_PROVIDER };
      }
      if (illustration.status === "fact-check") {
        // Un article déjà en ligne n'est pas dépublié automatiquement : il est signalé au tableau de bord.
        await setImageStrategy(env.DB, table, id, currentRejected || !current?.image_url ? "v4-retry" : "v4", `FACT_CHECK_REQUIRED : ${illustration.reason}`);
        await env.DB.prepare(`UPDATE ${table} SET publication_blocked_reason = 'FACT_CHECK_REQUIRED' WHERE id = ? AND status <> 'published'`).bind(id).run();
        await mark(env.DB, table, id, "fact-check-required", true);
        return { status: "fact-check-required", imageUrl: currentRejected ? null : (current?.image_url as string | null) ?? null, provider: GEMINI_ILLUSTRATION_PROVIDER, errorCode: "FACT_CHECK_REQUIRED" };
      }
      // Image choisie et verrouillée par la rédaction pendant le traitement : on s'arrête là.
      if (illustration.status !== "disabled" && illustration.reason === "IMAGE_LOCKED") return { status: "locked" };
      if (illustration.status !== "disabled") trace.push(`gemini ${illustration.status}: ${illustration.reason.slice(0, 80)}`);
    }
    const hasGoogleCse = Boolean(env.GOOGLE_IMAGE_SEARCH_API_KEY && env.GOOGLE_IMAGE_SEARCH_CX);
    const hasSerper = Boolean(env.SERPER_API_KEY);
    const hasScraper = Boolean(env.IMAGE_SCRAPER_SECRET);
    const forceOpenverse = options.provider === "openverse";
    const hasApify = !forceOpenverse && Boolean(env.APIFY_API || env.APIFY_API_2);
    const googleOnly = !forceOpenverse && (env.IMAGE_SOURCE_MODE ?? "google").toLowerCase() !== "licensed";
    if (googleOnly && !(hasSerper || hasGoogleCse || hasApify || hasScraper || env.BRIGHT_DATA_API_KEY)) {
      await mark(env.DB, table, id, "image-provider-not-configured", true);
      log("image_provider_not_configured", { articleId: id, provider: "google", required: true });
      return { status: "image-provider-not-configured", imageUrl: null, provider: "google-cse", errorCode: "GOOGLE_IMAGES_NOT_CONFIGURED" };
    }
    if (options.requireApify && !hasApify) {
      const errorCode = "APIFY_NOT_CONFIGURED";
      await mark(env.DB, table, id, errorCode, true);
      log("image_provider_not_configured", { articleId: id, provider: "apify", required: true });
      return { status: "image-provider-not-configured", imageUrl: null, provider: "apify", errorCode };
    }
    const provider = hasSerper || hasGoogleCse ? "google-cse" : hasApify ? "apify" : hasScraper ? "google-playwright" : env.BRIGHT_DATA_API_KEY ? "bright-data" : "openverse";
    if (!env.MEDIA_BUCKET || !env.MEDIA_PUBLIC_URL || !env.IMAGES) { await mark(env.DB, table, id, "image-provider-not-configured", true); log("image_provider_not_configured", { articleId: id, provider }); return { status: "image-provider-not-configured", imageUrl: null, provider }; }
    const plan = generateImageSearchQuery({ ...article, summary: article.summary ?? undefined, excerpt: article.excerpt ?? undefined, category: article.category ?? undefined });
    const query = appendExcludedTerms(plan.primaryQuery, plan.excludedTerms);
    const selectedQuery = forceOpenverse ? plan.entities.mainTopic : appendExcludedTerms(cleanArticleTitleForImageSearch(article.title), plan.excludedTerms);
    await env.DB.prepare(`UPDATE ${table} SET image_query = ?, image_search_provider = ?, image_search_status = 'searching', image_status = 'searching', image_search_locked = 1, image_search_started_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(selectedQuery, provider, id).run();
    log("start", { articleId: id, title: article.title, provider, query: selectedQuery, requestCount: 1 });
    const storage = createMediaStorage(env.MEDIA_BUCKET, env.MEDIA_PUBLIC_URL);
    type SelectedImage = { mediaId: string; url: string; query: string; score: number; sourceUrl: string; sourcePage: string; provider: ImageCandidate["provider"]; sourceName: string; credit?: string };
    // Assignée dans tryCandidates : le cast empêche TypeScript de figer « null ».
    let selected = null as SelectedImage | null;
    let lastSearchError = "";
    // Stratégie « photos gratuites et libres de droits uniquement » :
    //   1. photo principale de la page Wikipedia du sujet (Wikimedia Commons) ;
    //   2. archives Wikimedia Commons citant le sujet ;
    //   3. Openverse (CC0, CC BY, CC BY-SA).
    // Jamais de Google Images, de photo d'article source ni de photo d'un
    // confrère (hasReusableLicense). Chaque photo doit faire au moins
    // 1200×675 et passer la relecture visuelle (logo, filigrane, bandeau de
    // chaîne, texte incrusté, image générée). Sans photo valable, l'article
    // n'est pas publié et la recherche est relancée plus tard.
    const terms = relevanceTerms(article.title, plan.entities);
    // Moteur v5 : seules les photos notées ≥ 75/100 sont acceptées ; les anciennes
    // recherches « archives » (sans note) ne sont plus utilisées.
    const legacyEngine = (env.PHOTO_ENGINE ?? "v5").toLowerCase() === "legacy";
    const tryIllustration = async () => {
      try {
        const generated = await assignAiIllustration(env, table, id, { title: article.title, category: article.category ?? null, excerpt: article.excerpt ?? article.summary ?? null, content: article.content ?? null, tags: article.tags ?? [] }, trace);
        if (generated) {
          await setImageStrategy(env.DB, table, id, "v4", `Illustration générée par IA (visuel éditorial) : ${trace.join(" | ")}`.slice(0, 900));
          await photoSettled(env.DB, table, id);
          await mark(env.DB, table, id, "ready", true);
          log("complete", { articleId: id, provider: AI_ILLUSTRATION_PROVIDER, stored: generated.publicUrl, durationMs: Date.now() - start, status: "ai-illustration" });
          return { status: "ai-illustration" as const, mediaId: generated.mediaId, imageUrl: generated.publicUrl, provider: AI_ILLUSTRATION_PROVIDER };
        }
      } catch (error) {
        if ((error as Error)?.message === "IMAGE_LOCKED") return { status: "locked" as const };
        trace.push(`illustration IA KO: ${error instanceof Error ? error.message : String(error)}`.slice(0, 120));
      }
      return null;
    };
    const preferFlags = !force && !current?.image_url && Boolean(diplomaticScene(article.title));
    if (preferFlags) {
      const result = await tryIllustration();
      if (result) return result;
    }
    let visualAttempts = 0;
    let reviewUnavailable = false;
    const tryCandidates = async (candidates: ImageCandidate[], query: string, minRelevance: number, relaxed = false) => {
      const usable = candidates.filter((candidate) => (googleOnly || hasReusableLicense(candidate)) && isUsablePhoto(candidate, relaxed));
      const scored = usable.map((candidate) => ({ candidate, relevance: relevanceOf(candidate, terms), score: scoreImageCandidate(candidate, query.split(/\s+/)) }));
      const relevant = scored.filter(({ relevance }) => relevance >= minRelevance);
      trace.push(`${candidates[0]?.provider ?? "?"}: ${candidates.length} res, ${usable.length} photos, ${relevant.length} pertinentes`);
      const ranked = relevant
        .sort((a, b) => b.relevance - a.relevance || b.score - a.score || a.candidate.providerPosition - b.candidate.providerPosition)
        .slice(0, 4);
      for (const { candidate, relevance, score } of ranked) {
        if (selected || reviewUnavailable || visualAttempts >= 5) return;
        try {
          await mark(env.DB, table, id, "downloading", false);
          const optimized = await downloadAndConvertCandidate(env.IMAGES!, candidate);
          const minWidth = 1200;
          const [minRatio, maxRatio] = relaxed ? [0.6, 2.6] : [1.1, 2.4];
          if (!optimized.width || optimized.width < minWidth) throw new Error("IMAGE_TOO_SMALL");
          if (optimized.width && optimized.height && (optimized.width / optimized.height < minRatio || optimized.width / optimized.height > maxRatio)) throw new Error("IMAGE_NOT_LANDSCAPE");
          visualAttempts++;
          const review = await reviewPhoto(env, optimized, article);
          if (!review.accepted) {
            reviewUnavailable = review.unavailable === true;
            throw new Error(review.reason);
          }
          const duplicate = await findDuplicateMedia(env.DB, optimized.sha256, candidate.imageUrl);
          if (duplicate && duplicate.sha256_hash !== optimized.sha256) throw new Error("PHOTO_DUPLICATE_SOURCE_CHANGED");
          if (duplicate && await isMediaAssignedToAnotherArticle(env.DB, duplicate.id, lockKey(table, id))) throw new Error("MEDIA_ALREADY_ASSIGNED_TO_ANOTHER_ARTICLE");
          const credit = googleOnly
            ? `Source : ${hostOf(candidate.sourcePageUrl || candidate.imageUrl).replace(/^www\./, "") || "Google Images"} (via Google Images) · Recadrage BoboNews · ${candidate.sourcePageUrl}`
            : `${candidate.credit ?? photoCredit(candidate)} · Recadrage BoboNews · ${candidate.licenseUrl || "Domaine public"} · ${candidate.sourcePageUrl}`;
          if (duplicate && duplicate.rights_status !== "authorized") {
            // The exact pixels have just passed HD, visual and licence checks.
            // Refresh their evidence instead of permanently rejecting legacy assets.
            await env.DB.prepare("UPDATE media_assets SET rights_status='authorized', copyright_notice=?, credit=?, original_provider=?, validation_status='validated' WHERE id=? AND sha256_hash=?")
              .bind(candidate.copyrightNotice ?? candidate.licenseUrl ?? "Google Images — droits non vérifiés", credit, candidate.provider, duplicate.id, optimized.sha256).run();
          }
          const media = duplicate ?? await createMediaAsset(env.DB, storage!, optimized, { ...candidate, credit, copyrightNotice: candidate.copyrightNotice ?? (googleOnly ? "Google Images — droits non vérifiés" : undefined) }, query, article.category ?? "", article.title, id, googleOnly ? "google-editorial" : "licensed");
          selected = { mediaId: media.id, url: duplicate?.public_url_article ?? media.publicUrl, query, score: score + relevance * 20, sourceUrl: candidate.imageUrl, sourcePage: candidate.sourcePageUrl, provider: candidate.provider, sourceName: candidate.sourceName, credit };
          log("selected", { articleId: id, query, provider: candidate.provider, relevance, score, sourceUrl: candidate.imageUrl });
        } catch (error) { lastSearchError = error instanceof Error ? error.message : String(error); trace.push(`rejet ${hostOf(candidate.imageUrl)}: ${lastSearchError.slice(0, 60)}`); log("candidate_rejected", { articleId: id, provider: candidate.provider, reason: lastSearchError }); }
      }
    };

    // 0. Mode « Google uniquement » : photos de Google Images, sans logo ni
    //    filigrane (filtres d'adresse/domaine + relecture visuelle des pixels).
    if (googleOnly) {
      const googleQueries = [...new Set([selectedQuery, query, plan.exactEntityQuery].map((value) => value.trim()).filter(Boolean))].slice(0, 3);
      const purpose = options.purpose ?? "new";
      for (const googleQuery of googleQueries) {
        if (selected || reviewUnavailable || visualAttempts >= 5) break;
        const budget = await reserveGoogleQuery(env, purpose);
        if (!budget.ok) { lastSearchError = `GOOGLE_QUOTA: ${budget.reason}`; trace.push(`google: ${budget.reason}`); break; }
        try { await tryCandidates(await searchGoogleImages(env, googleQuery, `${table}:${id}`), googleQuery, purpose === "new" ? 1 : 2, true); }
        catch (error) { lastSearchError = error instanceof Error ? error.message : String(error); trace.push(`google KO: ${lastSearchError.slice(0, 80)}`); log("search_failed", { articleId: id, query: googleQuery, provider: "google", reason: lastSearchError }); }
      }
    }

    // 1. Photo des articles sources, uniquement sous licence Creative Commons déclarée.
    if (!googleOnly && !selected && !reviewUnavailable) {
      for (const sourceUrl of (await articleSourceUrls(env.DB, table, id, article)).slice(0, 3)) {
        if (selected || reviewUnavailable || visualAttempts >= 5) break;
        const candidate = await extractSourceArticleImage(sourceUrl, article.title);
        if (candidate?.license) {
          // Dimensions inconnues avant téléchargement : contrôle HD après conversion.
          await tryCandidates([{ ...candidate, width: 1200, height: 675 }], article.title, 0, true);
        }
      }
    }

    // Only catalogues providing explicit reusable licences are eligible.
    // Google results, RSS enclosures and official domains are not permissions.
    // 3a. Photo principale de la page Wikipedia du sujet (personne, lieu, institution).
    if (legacyEngine && !googleOnly && !selected && !reviewUnavailable) {
      // Pas de lieux : une photo de ville ou de pays n'illustre pas un événement.
      const entityQueries = [...new Set([...plan.entities.people, ...plan.entities.organizations, ...plan.entities.events].map((value) => value.trim()).filter((value) => value.length > 2))].slice(0, 2);
      for (const rawQuery of entityQueries) {
        if (selected || reviewUnavailable || visualAttempts >= 5) break;
        try { await tryCandidates(await searchWikipediaLeadImages(rawQuery), rawQuery, 1, true); }
        catch (error) { lastSearchError = String(error) || "WIKIPEDIA_SEARCH_FAILED"; trace.push(`wikipedia KO: ${lastSearchError.slice(0, 60)}`); }
      }
    }

    // 3b. Archives Wikimedia Commons : seulement des photos qui citent le sujet.
    if (legacyEngine && !googleOnly && !selected && !reviewUnavailable) {
      const archiveQueries = [...new Set([plan.exactEntityQuery, plan.entities.mainTopic].map((value) => value.replace(/\s+-\S+/g, "").trim()).filter(Boolean))].slice(0, 2);
      for (const rawQuery of archiveQueries) {
        if (selected || reviewUnavailable || visualAttempts >= 5) break;
        try { await tryCandidates(await searchWikimediaImages(rawQuery), rawQuery, (options.purpose ?? "new") === "new" ? 1 : 2, true); }
        catch (error) { lastSearchError = String(error) || "WIKIMEDIA_SEARCH_FAILED"; log("search_failed", { articleId: id, query: rawQuery, provider: "wikimedia-commons", reason: lastSearchError }); }
      }
    }

    // Openverse uniquement sur demande explicite, et jamais avec une requête
    // de catégorie générique (source des images « bizarres »).
    if (legacyEngine && !googleOnly && !selected && !reviewUnavailable) {
      try { await tryCandidates(await searchOpenverseImages(plan.entities.mainTopic), plan.entities.mainTopic, 2); }
      catch (error) { lastSearchError = String(error) || "OPENVERSE_SEARCH_FAILED"; }
    }
    // Pexels en dernier recours photo (clé requise, licence Pexels).
    if (legacyEngine && !googleOnly && !selected && !reviewUnavailable && env.PEXELS_API_KEY) {
      try { await tryCandidates(await searchPexelsImages(env.PEXELS_API_KEY, plan.entities.mainTopic), plan.entities.mainTopic, 1); }
      catch (error) { lastSearchError = String(error) || "PEXELS_SEARCH_FAILED"; }
    }
    // Moteur photo Bobo News : personnalité ou organisation citée comme nom propre,
    // sélection nationale (sport). Plus de photo « de contexte » (lieu, mot-clé secondaire).
    // Inutile si la recherche guidée a déjà eu lieu (quota de requêtes) ; elle est relancée toutes les 2 h.
    if (!selected && !photoSearched && env.IMAGES && env.MEDIA_BUCKET && env.MEDIA_PUBLIC_URL) {
      try {
        const engine = await import("./photo-retrofit");
        const engineArticle = { id: Number(id), slug: "", title: article.title, excerpt: article.excerpt ?? article.summary ?? null, tags: (article.tags ?? []).join(","), category: article.category ?? null, content: article.content ?? null, published_at: article.published_at ?? null };
        const engineTrace: string[] = [];
        // Le pipeline a déjà consommé des requêtes sortantes dans cette exécution.
        const counter = { n: 0, ext: 22 };
        const found = await engine.findReplacement(env as any, engineArticle as any, { score: 0, rights: { verified: false } as any, broken: false, duplicate: false }, counter, engineTrace, { only: ["wikipedia", "selection"] });
        trace.push(`moteur: ${engineTrace.join(" ; ").slice(0, 300)}`);
        if (found) {
          const stored = await engine.storeFoundPhoto(env as any, id, article.category, found, { registerBranding: table === "article_drafts" });
          const fields = engine.photoFields(found.candidate, stored);
          const saved = await env.DB.prepare(`UPDATE ${table} SET ${Object.keys(fields).map((key) => `${key} = ?`).join(", ")} WHERE id = ? AND COALESCE(featured_image_locked, 0) = 0`)
            .bind(...Object.values(fields), id).run();
          if (saved.meta?.changes === 0) return { status: "locked" };
          await photoSettled(env.DB, table, id);
          await setImageStrategy(env.DB, table, id, "v4", trace.join(" | ").slice(0, 900));
          log("complete", { articleId: id, provider: found.candidate.provider, tier: found.candidate.tier, stored: stored.publicUrl, durationMs: Date.now() - start, status: "ready" });
          return { status: "external", mediaId: stored.mediaId, imageUrl: stored.publicUrl, provider: found.candidate.provider };
        }
      } catch (error) {
        lastSearchError = `PHOTO_ENGINE: ${error instanceof Error ? error.message : String(error)}`.slice(0, 200);
        trace.push(lastSearchError);
      }
    }
    if (!selected) {
      // Aucune meilleure photo : le visuel éditorial déjà en place reste valide.
      if (isEditorialVisual && current?.image_url) {
        await setImageStrategy(env.DB, table, id, "v4", `Visuel éditorial conservé : ${trace.join(" | ")}`.slice(0, 900));
        await photoSettled(env.DB, table, id);
        await mark(env.DB, table, id, "ready", true);
        return { status: "kept", imageUrl: current.image_url as string, provider: EDITORIAL_VISUAL_PROVIDER };
      }
      await setImageStrategy(env.DB, table, id, "v4-retry", trace.join(" | "));
      // Rattrapage d'un article déjà illustré : sans meilleure photo, on garde
      // l'image actuelle plutôt que de laisser l'article sans visuel.
      if (force && !currentRejected && current?.image_url) {
        await mark(env.DB, table, id, "rights-review-pending", false);
        return { status: "review-pending", imageUrl: current.image_url as string, provider, errorCode: lastSearchError || "NO_BETTER_PHOTO" };
      }
      // Aucune photo pertinente et libre de droits : illustration éditoriale adaptée
      // au sujet (pictogramme du thème, couleurs de la rubrique, logo et rubrique),
      // jamais une photo trompeuse ni le fond bleu générique. Une nouvelle recherche
      // photo a lieu au plus quelques fois pendant 48 h (voir PHOTO_UPGRADE_WHERE).
      // Règle : jamais de fond générique à la place d'une photo manquante. La
      // publication attend (IMAGE_PENDING) ; nouvelle recherche planifiée
      // (PHOTO_DUE_WHERE, au plus une par heure pendant 48 h) ou photo validée
      // à la main depuis la médiathèque.
      // Sujet abstrait (ni personne, ni événement précis, ni drame) : illustration générée
      // par IA, gratuite (Workers AI), signée et marquée « Illustration générée par IA ».
      if (!preferFlags) {
        const result = await tryIllustration();
        if (result) return result;
      }
      if ((env.PHOTO_EDITORIAL_FALLBACK ?? "").toLowerCase() !== "on") {
        await setImageStrategy(env.DB, table, id, "v4-retry", `IMAGE_PENDING : aucune photo pertinente notée ≥ 75/100 aux droits vérifiés | ${trace.join(" | ")}`.slice(0, 900));
        await env.DB.prepare(`UPDATE ${table} SET publication_blocked_reason = CASE WHEN publication_blocked_reason IS NULL OR publication_blocked_reason LIKE 'PHOTO_%' THEN 'PHOTO_IMAGE_PENDING' ELSE publication_blocked_reason END WHERE id = ?`).bind(id).run();
        await mark(env.DB, table, id, "image_pending", false);
        log("complete", { articleId: id, provider: null, durationMs: Date.now() - start, status: "image_pending" });
        return { status: "image_pending", imageUrl: null, provider, errorCode: lastSearchError || "PHOTO_IMAGE_PENDING" };
      }
      if (env.MEDIA_BUCKET && env.MEDIA_PUBLIC_URL) {
        try {
          const visual = await assignEditorialVisual(env, table, id, { title: article.title, category: article.category ?? null, excerpt: article.excerpt ?? article.summary ?? null, tags: article.tags ?? [] });
          await setImageStrategy(env.DB, table, id, "v4", `Illustration éditoriale (aucune photo pertinente) : ${trace.join(" | ")}`.slice(0, 900));
          await photoSettled(env.DB, table, id);
          await mark(env.DB, table, id, "ready", true);
          log("complete", { articleId: id, provider: EDITORIAL_VISUAL_PROVIDER, stored: visual.publicUrl, durationMs: Date.now() - start, status: "editorial" });
          return { status: "editorial", mediaId: visual.mediaId, imageUrl: visual.publicUrl, provider: EDITORIAL_VISUAL_PROVIDER };
        } catch (error) {
          if ((error as Error)?.message === "IMAGE_LOCKED") return { status: "locked" };
          trace.push(`illustration KO: ${error instanceof Error ? error.message : String(error)}`.slice(0, 120));
        }
      }
      const status = "failed";
      await env.DB.prepare(`UPDATE ${table} SET publication_blocked_reason = CASE WHEN publication_blocked_reason IS NULL OR publication_blocked_reason LIKE 'PHOTO_%' THEN 'PHOTO_NO_VALID_IMAGE' ELSE publication_blocked_reason END WHERE id = ?`).bind(id).run();
      if (table === "articles") await env.DB.prepare("UPDATE articles SET failure_code = ?, failure_message = ?, image_search_provider = ? WHERE id = ?").bind(lastSearchError || status.toUpperCase(), lastSearchError || status, provider, id).run();
      else await env.DB.prepare("UPDATE article_drafts SET image_search_provider = ? WHERE id = ?").bind(provider, id).run();
      await mark(env.DB, table, id, status, true);
      return { status, imageUrl: null, provider, errorCode: lastSearchError || status };
    }
    await usage(env.DB, "success_count"); const assignment = await assignMediaToArticle(env.DB, table, id, selected.mediaId, selected.url, article.title, selected.sourceName, selected.query, false, selected.credit); if (!assignment.changed) { await setImageStrategy(env.DB, table, id, "v4-retry", "PHOTO_LOCKED_REQUIRES_REVIEW"); return { status: "locked", imageUrl: current?.image_url }; } await env.DB.prepare(`UPDATE ${table} SET image_source_url = ?, image_source_page = ?, image_query = ?, image_search_provider = ? WHERE id = ?`).bind(selected.sourceUrl, selected.sourcePage, selected.query, selected.provider, id).run(); await mark(env.DB, table, id, "ready", true);
    await setImageStrategy(env.DB, table, id, "v4", trace.join(" | "));
    await restorePublished(env.DB, table, id);
    log("complete", { articleId: id, query: selected.query, provider: selected.provider, score: selected.score, stored: selected.url, durationMs: Date.now() - start, status: "ready" }); return { status: "external", mediaId: selected.mediaId, imageUrl: selected.url, provider: selected.provider };
  } finally { await releaseLock(env.DB, lockId); }
}

const RELEVANCE_STOP_WORDS = new Set("avec dans pour sans sous vers chez entre après avant depuis pendant contre selon leurs leur cette ces sont être avoir fait faire plus moins tout tous toute toutes alors ainsi comme mais donc encore aussi très trop quand quoi comment pourquoi elle elles ils nous vous face fois deux trois veut peut doit dont ceux celle celui une des les aux est ont the and for with from that this what into over".split(" "));

function normalizeText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Mots du sujet (titre + entités) qui doivent apparaître autour d'une photo pertinente. */
export function relevanceTerms(title: string, entities: Pick<ArticleEntities, "people" | "organizations" | "locations" | "products" | "events">): string[] {
  const entityWords = [...entities.people, ...entities.organizations, ...entities.products, ...entities.events, ...entities.locations].flatMap((value) => value.split(/\s+/));
  const titleWords = cleanArticleTitleForImageSearch(title).split(/[\s'’-]+/);
  return [...new Set([...entityWords, ...titleWords].map(normalizeText).filter((word) => word.length > 3 && !RELEVANCE_STOP_WORDS.has(word)))];
}

/** Nombre de mots du sujet présents dans le titre de l'image ou l'adresse de sa page. */
export function relevanceOf(candidate: Pick<ImageCandidate, "title" | "sourcePageUrl" | "imageUrl">, terms: string[]): number {
  let page = candidate.sourcePageUrl ?? "";
  try { page = decodeURIComponent(page); } catch { /* adresse déjà décodée */ }
  const haystack = normalizeText(`${candidate.title ?? ""} ${page} ${candidate.imageUrl ?? ""}`).replace(/[^a-z0-9]+/g, " ");
  return terms.filter((term) => (` ${haystack} `).includes(` ${normalizeText(term)} `)).length;
}

/** Vraie photo exploitable en couverture : pas de logo, d'illustration, de banque d'images filigranée ni de réseau social. */
export function isUsablePhoto(candidate: Pick<ImageCandidate, "imageUrl" | "sourcePageUrl" | "title" | "width" | "height" | "sourceDomain">, relaxed = false): boolean {
  const url = candidate.imageUrl.toLowerCase();
  if ([candidate.sourceDomain, hostOf(candidate.sourcePageUrl), hostOf(candidate.imageUrl)].some(host => host && (isPressDomain(host) || isFromBlockedDomain(`https://${host}/`)))) return false;
  if (!/^https:\/\//.test(url) || /\.(svg|gif|ico)(?:$|[?#])/.test(url) || /\.(svg|png|pdf|tiff?)$/i.test(candidate.title ?? "")) return false;
  // Mots entiers : « Photographie de… » contient « graph », « Silicon Valley » contient « icon ».
  if (/(?<![a-z])(?:logos?|favicon|icons?|avatar|sprite|badge|placeholder|default[-_]?image|banner|infographi\w*|carte[-_]|map[-_]|blason|coat[-_]of[-_]arms|flag[-_]of|drapeau|diagram\w*|chart|graph|schema|clipart|vector|illustration|cartoon|dessin|meme)(?![a-z])/.test(`${url} ${normalizeText(candidate.title ?? "")}`)) return false;
  if (/watermark|screenshot|screencap|video[-_ ]?thumbnail|overlay|miniature|vignette|publicsenat|rmcsport/i.test(`${url} ${candidate.sourcePageUrl} ${candidate.title}`)) return false;
  if (isStockOrSocialDomain(candidate.sourceDomain) || isStockOrSocialDomain(hostOf(candidate.sourcePageUrl)) || isStockOrSocialDomain(hostOf(candidate.imageUrl))) return false;
  if (candidate.width < 1200) return false;
  if (candidate.height < 675) return false;
  if (candidate.width > 0 && candidate.height > 0) {
    const ratio = candidate.width / candidate.height;
    if (ratio < (relaxed ? 0.6 : 1.1) || ratio > (relaxed ? 2.6 : 2.4)) return false;
  }
  return true;
}

function hostOf(url?: string) {
  try { return url ? new URL(url).hostname : ""; } catch { return ""; }
}

/** Crédit affiché sous la photo : le site d'origine, ou « DR » pour une photo de presse. */
export function photoCredit(candidate: Pick<ImageCandidate, "sourcePageUrl" | "sourceDomain" | "imageUrl">): string {
  const host = (hostOf(candidate.sourcePageUrl) || candidate.sourceDomain || hostOf(candidate.imageUrl)).replace(/^www\./, "");
  if (!host || isPressDomain(host) || isFromBlockedDomain(`https://${host}/`)) return "Photo DR";
  return `Photo DR / ${host}`;
}

/** Adresses des articles sources (cluster du brouillon, ou URL source de l'article). */
async function articleSourceUrls(db: D1Database, table: ArticleTable, id: string, article: ArticleInput): Promise<string[]> {
  const urls = [article.source_url, article.sourceUrl].filter((value): value is string => Boolean(value && /^https?:\/\//.test(value)));
  if (table === "article_drafts") {
    try {
      const rows = await db.prepare("SELECT r.url FROM article_drafts d JOIN cluster_items ci ON ci.cluster_id = d.cluster_id JOIN raw_items r ON r.id = ci.raw_item_id WHERE d.id = ? ORDER BY r.published_at DESC LIMIT 5").bind(Number(id)).all<{ url: string }>();
      urls.push(...(rows.results ?? []).map((row) => row.url).filter(Boolean));
    } catch { /* schéma de cluster absent */ }
  }
  return [...new Set(urls)];
}

/** Trace la stratégie appliquée (v2 = recherche « vraie photo » au plus près du sujet). */
async function setImageStrategy(db: D1Database, table: ArticleTable, id: string, value: string, trace = "") {
  try { await db.prepare(`UPDATE ${table} SET image_strategy = ?, image_search_completed_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(value, id).run(); }
  catch { /* colonne créée par le rattrapage planifié */ }
  try { await db.prepare(`UPDATE ${table} SET image_search_trace = ? WHERE id = ?`).bind(trace.slice(0, 900), id).run(); }
  catch {
    try { await db.prepare(`ALTER TABLE ${table} ADD COLUMN image_search_trace TEXT`).run(); await db.prepare(`UPDATE ${table} SET image_search_trace = ? WHERE id = ?`).bind(trace.slice(0, 900), id).run(); }
    catch { /* suivi facultatif */ }
  }
}

export type ImageSearchPurpose = "new" | "backfill";

/**
 * Economie de credits Google Images. Le quota gratuit (100 requetes par jour,
 * remis a zero a minuit heure du Pacifique) est partage ainsi :
 *  - GOOGLE_RESERVED_FOR_NEW requetes restent toujours disponibles pour les
 *    nouveaux articles (1 article par heure = 24 photos par jour) ;
 *  - le reste sert au remplacement des anciennes photos.
 */
export const GOOGLE_DAILY_QUERY_LIMIT = 100;
export const GOOGLE_RESERVED_FOR_NEW = 26;

export function googleQuotaDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Decision pure : une requete est-elle autorisee pour cet usage ? */
export function canSpendGoogleQuery(used: number, purpose: ImageSearchPurpose, limit = GOOGLE_DAILY_QUERY_LIMIT, reserved = GOOGLE_RESERVED_FOR_NEW) {
  if (used >= limit) return false;
  return purpose === "new" ? true : used < limit - reserved;
}

async function ensureBudgetSchema(db: D1Database) {
  await db.prepare("CREATE TABLE IF NOT EXISTS image_google_budget (day TEXT PRIMARY KEY, used INTEGER NOT NULL DEFAULT 0, used_new INTEGER NOT NULL DEFAULT 0, used_backfill INTEGER NOT NULL DEFAULT 0, exhausted TEXT NOT NULL DEFAULT '', updated_at TEXT DEFAULT CURRENT_TIMESTAMP)").run();
}

async function reserveGoogleQuery(env: PipelineEnv, purpose: ImageSearchPurpose): Promise<{ ok: boolean; reason?: string }> {
  try {
    await ensureBudgetSchema(env.DB);
    const limit = Number(env.IMAGE_SEARCH_DAILY_LIMIT ?? GOOGLE_DAILY_QUERY_LIMIT) || GOOGLE_DAILY_QUERY_LIMIT;
    const day = googleQuotaDay();
    await env.DB.prepare("INSERT OR IGNORE INTO image_google_budget (day) VALUES (?)").bind(day).run();
    const row = await env.DB.prepare("SELECT used FROM image_google_budget WHERE day = ?").bind(day).first<{ used: number }>();
    if (!canSpendGoogleQuery(row?.used ?? 0, purpose, limit)) return { ok: false, reason: purpose === "new" ? "quota du jour atteint" : `quota rattrapage atteint (${row?.used ?? 0}/${limit - GOOGLE_RESERVED_FOR_NEW})` };
    const column = purpose === "new" ? "used_new" : "used_backfill";
    await env.DB.prepare(`UPDATE image_google_budget SET used = used + 1, ${column} = ${column} + 1, updated_at = CURRENT_TIMESTAMP WHERE day = ?`).bind(day).run();
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

async function exhaustedGoogleProviders(db: D1Database): Promise<Set<string>> {
  try {
    await ensureBudgetSchema(db);
    const row = await db.prepare("SELECT exhausted FROM image_google_budget WHERE day = ?").bind(googleQuotaDay()).first<{ exhausted: string }>();
    return new Set((row?.exhausted ?? "").split(",").filter(Boolean));
  } catch {
    return new Set();
  }
}

async function markGoogleProviderExhausted(db: D1Database, name: string) {
  try {
    const day = googleQuotaDay();
    await db.prepare("INSERT OR IGNORE INTO image_google_budget (day) VALUES (?)").bind(day).run();
    await db.prepare("UPDATE image_google_budget SET exhausted = CASE WHEN instr(',' || exhausted || ',', ',' || ? || ',') > 0 THEN exhausted ELSE trim(exhausted || ',' || ?, ',') END WHERE day = ?").bind(name, name, day).run();
  } catch { /* suivi facultatif */ }
}

/** Photos fournies par les flux RSS des articles sources du cluster. */
async function articleFeedImages(db: D1Database, table: ArticleTable, id: string, title: string): Promise<ImageCandidate[]> {
  if (table !== "article_drafts") return [];
  try {
    const rows = await db.prepare(`
      SELECT r.url, r.image_url FROM article_drafts d
      JOIN cluster_items ci ON ci.cluster_id = d.cluster_id
      JOIN raw_items r ON r.id = ci.raw_item_id
      WHERE d.id = ? AND r.image_url IS NOT NULL AND r.image_url LIKE 'https://%'
      ORDER BY r.published_at DESC LIMIT 4
    `).bind(Number(id)).all<{ url: string; image_url: string }>();
    return (rows.results ?? []).map((row, index) => ({
      title,
      imageUrl: row.image_url,
      thumbnailUrl: row.image_url,
      sourcePageUrl: row.url,
      sourceDomain: hostOf(row.image_url),
      sourceName: "Article source",
      width: 0,
      height: 0,
      provider: "article-source" as const,
      providerPosition: index + 1,
    }));
  } catch {
    return [];
  }
}

