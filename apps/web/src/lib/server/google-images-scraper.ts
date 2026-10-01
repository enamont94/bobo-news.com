import { createHash } from "node:crypto";
import { mkdir, access, readdir } from "node:fs/promises";
import path from "node:path";
import { buildImageQuery, buildFallbackQuery } from "./image-search-query";

const TIMEOUT_MS = Number(process.env.GOOGLE_IMAGES_TIMEOUT_MS ?? 20_000);
const MAX_BYTES = 15 * 1024 * 1024;
const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15",
];

type ArticleImageInput = { id: string; slug?: string; title: string; category?: string; tags?: string[]; excerpt?: string };
export type ScrapedCandidate = { url: string; width: number; height: number; alt: string; sourcePage?: string; provider?: "bright-data" | "google-playwright" | "google-cse" };
export type GoogleImageResult = { path: string; query: string; selectedUrl?: string; fallback: boolean; sourceUrl?: string; artist?: string; license?: string; licenseUrl?: string; };

function brightDataCandidates(value: unknown, query: string, output: ScrapedCandidate[] = []): ScrapedCandidate[] {
  if (typeof value === "string") {
    const urls = value.replaceAll("\\/", "/").match(/https?:\/\/[^\s"'<>\\]+/gi) ?? [];
    for (const url of urls.map((item) => item.replace(/[),.;]+$/, ""))) {
      if (!/\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(url) || /(google|gstatic|googleusercontent)\./i.test(url)) continue;
      output.push({ url, width: 0, height: 0, alt: query, sourcePage: url, provider: "bright-data" });
    }
    return output;
  }
  if (Array.isArray(value)) { value.forEach((item) => brightDataCandidates(item, query, output)); return output; }
  if (!value || typeof value !== "object") return output;
  const item = value as Record<string, unknown>;
  const url = [item.imageUrl, item.image_url, item.original, item.originalUrl, item.image].find((entry) => typeof entry === "string" && /^https:\/\//i.test(entry)) as string | undefined;
  if (url && !/(google|gstatic|googleusercontent)\./i.test(url)) output.push({ url, width: Number(item.width ?? item.image_width ?? 0), height: Number(item.height ?? item.image_height ?? 0), alt: typeof item.title === "string" ? item.title : query, sourcePage: typeof item.contextLink === "string" ? item.contextLink : url, provider: "bright-data" });
  Object.values(item).forEach((child) => brightDataCandidates(child, query, output));
  return output;
}

async function scrapeBrightDataImages(query: string): Promise<ScrapedCandidate[]> {
  const apiKey = process.env.BRIGHT_DATA_API_KEY;
  if (!apiKey) throw new Error("BRIGHT_DATA_NOT_CONFIGURED");
  const response = await fetch(process.env.BRIGHT_DATA_ENDPOINT ?? "https://api.brightdata.com/request", { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ zone: process.env.BRIGHT_DATA_ZONE ?? "bobo_news_images", url: `https://www.google.com/search?tbm=isch&safe=active&q=${encodeURIComponent(query)}`, format: "json", data_format: "parsed" }), signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`BRIGHT_DATA_HTTP_${response.status}`);
  const data = await response.json().catch(async () => ({ body: await response.text() }));
  return dedupe(brightDataCandidates(data, query)).slice(0, 12);
}

export function isGoogleBlockedPage(pageUrl: string, pageText: string): boolean {
  return /\/sorry(?:\/|$)/i.test(pageUrl) || /unusual traffic|trafic exceptionnel|nos systÃ¨mes ont dÃ©tectÃ©|captcha/i.test(pageText);
}

function log(label: string, value: string) { console.info(`${label} ${value}`); }
function randomItem<T>(items: T[]) { return items[Math.floor(Math.random() * items.length)]; }
function sleep(ms: number) { return new Promise(resolve => setTimeout(resolve, ms)); }
function looksLikeNoise(url: string, alt: string) {
  return /(logo|icon|favicon|emoji|sprite|avatar|screenshot|capture|pixel|banner|badge|placeholder|\.gif(?:$|\?)|\.svg(?:$|\?))/i.test(`${url} ${alt}`);
}
function isExternalImage(url: string) {
  try { const parsed = new URL(url); return parsed.protocol === "https:" && !/(google|gstatic|googleusercontent)\./i.test(parsed.hostname); } catch { return false; }
}
function isGoogleThumbnail(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && /(google|gstatic|googleusercontent)\./i.test(parsed.hostname);
  } catch { return false; }
}
function isThumbnailSource(url: string) { return isExternalImage(url) || isGoogleThumbnail(url); }
function dedupe(candidates: ScrapedCandidate[]) {
  return [...new Map(candidates.map(candidate => [candidate.url.split("?")[0], candidate])).values()];
}

async function searchGoogleCustomImages(query: string, maxResults: number): Promise<ScrapedCandidate[]> {
  const apiKey = process.env.GOOGLE_CSE_API_KEY;
  const cx = process.env.GOOGLE_CSE_CX;
  if (!apiKey || !cx) throw new Error("GOOGLE_CSE_NOT_CONFIGURED");
  const endpoint = new URL("https://www.googleapis.com/customsearch/v1");
  endpoint.searchParams.set("key", apiKey);
  endpoint.searchParams.set("cx", cx);
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("searchType", "image");
  endpoint.searchParams.set("safe", "active");
  endpoint.searchParams.set("num", String(Math.min(maxResults, 10)));
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`GOOGLE_CSE_HTTP_${response.status}`);
  const data = await response.json() as { items?: Array<{ link?: string; title?: string; image?: { contextLink?: string; width?: number; height?: number } }> };
  return dedupe((data.items ?? []).map((item) => ({
    url: item.link ?? "",
    width: Number(item.image?.width ?? 0),
    height: Number(item.image?.height ?? 0),
    alt: item.title ?? query,
    sourcePage: item.image?.contextLink,
    provider: "google-cse" as const,
  })).filter((candidate) => isExternalImage(candidate.url) && !looksLikeNoise(candidate.url, candidate.alt)));
}

export async function scrapeGoogleImages(query: string, maxResults = 12): Promise<ScrapedCandidate[]> {
  // Dynamic import keeps non-image server routes usable when the optional browser is unavailable.
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: randomItem(USER_AGENTS),
    viewport: { width: 1200 + Math.floor(Math.random() * 260), height: 760 + Math.floor(Math.random() * 180) },
    locale: "fr-FR",
  });
  const page = await context.newPage();
  try {
    const url = `https://www.google.com/search?tbm=isch&safe=active&q=${encodeURIComponent(query)}`;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: TIMEOUT_MS });
    await page.waitForTimeout(900 + Math.floor(Math.random() * 900));
    const consent = page.getByRole("button", { name: /tout accepter|accepter tout|i agree|accept all/i }).first();
    if (await consent.isVisible().catch(() => false)) await consent.click().catch(() => undefined);
    const reject = page.getByRole("button", { name: /tout refuser|reject all/i }).first();
    if (await reject.isVisible().catch(() => false)) await reject.click().catch(() => undefined);
    const body = (await page.locator("body").innerText().catch(() => "")).toLowerCase();
    if (isGoogleBlockedPage(page.url(), body)) throw new Error("GOOGLE_BLOCKED");
    const thumbnails = page.locator("img");
    const count = Math.min(await thumbnails.count(), 40);
    const candidates: ScrapedCandidate[] = [];
    for (let index = 0; index < count; index += 1) {
      const thumbnail = thumbnails.nth(index);
      const src = (await thumbnail.getAttribute("src").catch(() => null)) ?? (await thumbnail.getAttribute("data-src").catch(() => null));
      const alt = (await thumbnail.getAttribute("alt").catch(() => null)) ?? "";
      if (!src || !isThumbnailSource(src) || looksLikeNoise(src, alt)) continue;
      await thumbnail.scrollIntoViewIfNeeded().catch(() => undefined);
      await thumbnail.click({ timeout: 2_000 }).catch(() => undefined);
      await page.waitForTimeout(250 + Math.floor(Math.random() * 250));
      const large = await page.locator("img").evaluateAll((images: HTMLImageElement[]) => images.map((image: HTMLImageElement) => ({ src: image.currentSrc || image.src, width: image.naturalWidth, height: image.naturalHeight, alt: image.alt || "" })));
      for (const image of large) {
        if (image.src && isExternalImage(image.src) && image.width >= 800 && image.height >= 450 && !looksLikeNoise(image.src, image.alt)) candidates.push({ ...image, provider: "google-playwright" });
      }
      if (candidates.length >= maxResults) break;
    }
    const result = dedupe(candidates).slice(0, maxResults);
    if (result.length) return result;
    return await searchGoogleCustomImages(query, maxResults);
  } catch (error) {
    // Playwright failures must be replaced by the official Google API result.
    // Preserve API configuration/auth/quota errors so the Worker can report the
    // real cause instead of incorrectly calling the run "no result".
    return await searchGoogleCustomImages(query, maxResults).catch((apiError) => { throw apiError instanceof Error ? apiError : error; });
  } finally { await browser.close(); }
}

async function downloadAndOptimize(candidate: ScrapedCandidate, article: ArticleImageInput): Promise<string | null> {
  const response = await fetch(candidate.url, { headers: { "user-agent": randomItem(USER_AGENTS), accept: "image/avif,image/webp,image/jpeg,image/png" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`IMAGE_HTTP_${response.status}`);
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.startsWith("image/") || /svg|gif/i.test(contentType)) throw new Error("IMAGE_TYPE_REJECTED");
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 10_000 || buffer.length > MAX_BYTES) throw new Error("IMAGE_SIZE_REJECTED");
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  const sharp = (await import("sharp")).default;
  const metadata = await sharp(buffer).metadata();
  if (!metadata.width || !metadata.height || metadata.width < 800 || metadata.height < 450) throw new Error("IMAGE_DIMENSIONS_REJECTED");
  const year = new Date().getUTCFullYear();
  const month = String(new Date().getUTCMonth() + 1).padStart(2, "0");
  const relativeDir = `/media/articles/${year}/${month}`;
  const targetDir = path.join(process.cwd(), "public", relativeDir.replace(/^\//, ""));
  await mkdir(targetDir, { recursive: true });
  const filename = `${article.slug || createHash("sha1").update(article.id).digest("hex")}.webp`;
  const targetPath = path.join(targetDir, filename);
  await sharp(buffer).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toFile(targetPath);
  return `${relativeDir}/${filename}`;
}

export async function ensureArticleImage(article: ArticleImageInput): Promise<GoogleImageResult> {
  let existingPath = "";
  if (article.slug) {
    const root = path.join(process.cwd(), "public", "media", "articles");
    try {
      const files = await readdir(root, { recursive: true });
      const match = files.find(file => file.toString().endsWith(`${path.sep}${article.slug}.webp`) || file.toString() === `${article.slug}.webp`);
      if (match) existingPath = `/media/articles/${match.toString().replaceAll(path.sep, "/")}`;
      if (existingPath) { await access(path.join(process.cwd(), "public", existingPath.slice(1))); log("Image retenue:", existingPath); return { path: existingPath, query: "cache", fallback: false }; }
    } catch { /* no cache yet */ }
  }

  const { generateSemanticQueries } = await import("./image-search-query");
  const queries = generateSemanticQueries(article.title, article.tags ?? []);
  const started = Date.now();
  let lastError = "";
  
  const { searchWikimediaCommons } = await import("./wikimedia-scraper");

  for (const query of [...new Set(queries)]) {
    log("Recherche Wikimedia:", query);
    try {
      const candidates = await searchWikimediaCommons(query, 3);
      for (const candidate of candidates) {
        try {
          const fakeCandidate = { url: candidate.url, width: 800, height: 600, alt: candidate.title };
          const savedPath = await downloadAndOptimize(fakeCandidate, article);
          if (savedPath) {
            log("Telechargement Wikimedia:", "OK");
            return { path: savedPath, query, selectedUrl: candidate.url, fallback: false, sourceUrl: candidate.sourceUrl, artist: candidate.artist, license: candidate.license, licenseUrl: candidate.licenseUrl };
          }
        } catch (error) {
          lastError = error instanceof Error ? error.message : "WIKIMEDIA_DOWNLOAD_FAILED";
        }
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : "WIKIMEDIA_SEARCH_FAILED";
    }
  }

  log("Erreur eventuelle:", lastError || "Aucune image Wikimedia valide");
  log("Temps:", `${Date.now() - started} ms`);
  return { path: "", query: queries[0] ?? "", fallback: true };
}


