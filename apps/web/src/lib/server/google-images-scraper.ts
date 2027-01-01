
const TIMEOUT_MS = Number(process.env.GOOGLE_IMAGES_TIMEOUT_MS ?? 20_000);
const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15",
];

export type ScrapedCandidate = { url: string; width: number; height: number; alt: string; sourcePage?: string; provider?: "bright-data" | "google-playwright" | "google-cse" };

export function isGoogleBlockedPage(pageUrl: string, pageText: string): boolean {
  return /\/sorry(?:\/|$)/i.test(pageUrl) || /unusual traffic|trafic exceptionnel|nos systÃ¨mes ont dÃ©tectÃ©|captcha/i.test(pageText);
}

function randomItem<T>(items: T[]) { return items[Math.floor(Math.random() * items.length)]; }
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
