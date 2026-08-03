const LOGO_PATTERNS = [
  /logo/i,
  /favicon/i,
  /apple-touch-icon/i,
  /icon-?\d+/i,
  /icon\.(png|ico|svg)/i,
  /cropped-[a-z-]+-\d+x\d+/i,
  /site_logo/i,
  /header-logo/i,
  /nav-logo/i,
  /brand-logo/i,
  /logo-\d+/i,
  /logo-small/i,
  /logo-header/i,
  /logo-footer/i,
  /logo-white/i,
  /sprite/i,
  /badge/i,
  /avatar/i,
  /profile/i,
  /author/i,
  /button/i,
  /banner/i,
  /placeholder/i,
  /pixel/i,
  /tracking/i,
  /spacer/i,
  /blank/i,
  /loading/i,
  /watermark/i,
  /shutterstock/i,
  /getty/i,
  /istock/i,
  /vector/i,
  /illustration/i,
  /graphic/i,
];

export function isLogoUrl(url?: string): boolean {
  if (!url) return false;
  return LOGO_PATTERNS.some((p) => p.test(url));
}

export type ImageSearchResult = {
  url: string;
  alt: string;
  credit?: string;
  source: "openverse" | "serper" | "unsplash" | "pexels" | "wikimedia";
  width?: number;
  height?: number;
};

type SearchProvider = "openverse" | "serper" | "unsplash" | "pexels" | "wikimedia";

const BLOCKED_IMAGE_DOMAINS = [
  "lemonde.fr",
  "france24.com",
  "franceinfo.fr",
  "francetvinfo.fr",
  "bfmtv.com",
  "cnews.fr",
  "rfi.fr",
  "rmcsport.bfmtv.com",
  "rmcsport.com",
  "youtube.com",
  "ytimg.com",
  "dailymotion.com",
  "instagram.com",
  "facebook.com",
  "fbsbx.com",
  "x.com",
  "twitter.com",
  "tiktok.com",
  "linkedin.com",
  "reddit.com",
  "francetv.info",
  "francetv.fr",
  "france.tv",
  "radiofrance.fr",
  "ici.fr",
  "tf1.fr",
  "tf1info.fr",
  "lci.fr",
  "lefigaro.fr",
  "liberation.fr",
  "ouest-france.fr",
  "sudouest.fr",
  "la-croix.com",
  "lacroix.com",
  "mediapart.fr",
  "lexpress.fr",
  "lepoint.fr",
  "lesechos.fr",
  "latribune.fr",
  "futura-sciences.com",
  "telerama.fr",
  "lequipe.fr",
  "publicsenat.fr",
  "europe1.fr",
  "humanite.fr",
  "lopinion.fr",
  "rtl.fr",
  "groupem6.fr",
  "20minutes.fr",
  "leparisien.fr",
  "courrierinternational.com",
  "challenges.fr",
  "i24news.tv",
];

export function isBlockedDomain(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return BLOCKED_IMAGE_DOMAINS.some((domain) => host === domain || host.endsWith("." + domain));
}

export function isFromBlockedDomain(url: string): boolean {
  try {
    return isBlockedDomain(new URL(url).hostname);
  } catch {
    return false;
  }
}

const BLOCKED_PATTERNS = [
  /logo/i,
  /favicon/i,
  /icon/i,
  /pixel/i,
  /tracking/i,
  /spacer/i,
  /blank/i,
  /placeholder/i,
  /banner/i,
  /badge/i,
  /avatar/i,
  /profile/i,
  /author/i,
  /button/i,
  /sprite/i,
  /thumbnail/i,
  /loading/i,
];

const IMAGE_MIN_WIDTH = 400;
const IMAGE_MIN_HEIGHT = 300;
const REQUEST_TIMEOUT = 6000;

function isImageValid(url: string): boolean {
  if (!/^https:\/\//i.test(url)) return false;
  if (BLOCKED_PATTERNS.some((p) => p.test(url))) return false;
  if (isFromBlockedDomain(url)) return false;
  return true;
}

export function validateCandidateImage(image: { url: string; width?: number; height?: number; alt?: string }): boolean {
  if (!image.url || !/^https:\/\//i.test(image.url)) {
    return false;
  }

  if (isFromBlockedDomain(image.url)) {
    return false;
  }

  const BLOCKED_PATTERNS_VAL = [
    /logo/i,
    /favicon/i,
    /icon/i,
    /pixel/i,
    /tracking/i,
    /spacer/i,
    /blank/i,
    /placeholder/i,
    /banner/i,
    /badge/i,
    /avatar/i,
    /profile/i,
    /author/i,
    /button/i,
    /sprite/i,
    /loading/i,
    /ad[s]?\b/i,
    /advertisement/i,
    /publicite/i,
    /watermark/i,
    /stock/i,
    /shutterstock/i,
    /getty/i,
    /istock/i,
    /vector/i,
    /illustration/i,
    /graphic/i
  ];

  if (BLOCKED_PATTERNS_VAL.some(p => p.test(image.url) || (image.alt && p.test(image.alt)))) {
    return false;
  }

  const width = image.width ?? 800;
  const height = image.height ?? 600;

  if (width < 400 || height < 300) {
    return false;
  }

  const ratio = width / height;
  if (ratio < 1.1) {
    return false;
  }

  return true;
}

const IMAGE_STOPWORDS = new Set(["le", "la", "les", "un", "une", "des", "de", "du", "d", "et", "ou", "à", "au", "aux", "en", "dans", "sur", "pour", "avec", "par", "face", "après", "avant", "entre", "vers", "qui", "que"]);

function buildSearchQuery(title: string, tags?: string[], category?: string): string {
  const parts: string[] = [];
  if (title) {
    const titleTerms = title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\w\s-]/g, " ")
      .toLowerCase()
      .split(/\s+/)
      .filter((term) => term.length > 2 && !IMAGE_STOPWORDS.has(term))
      .slice(0, 3);
    parts.push(...titleTerms);
  }
  if (tags?.length) parts.push(...tags.slice(0, 2));
  if (category && parts.length < 2) parts.push(newsCategoryToSearchTerm(category));
  return parts.filter(Boolean).join(" ").slice(0, 200);
}

function newsCategoryToSearchTerm(category: string): string {
  const map: Record<string, string> = {
    france: "France actualités",
    international: "monde géopolitique",
    tech: "technologie innovation",
    sport: "sport compétition",
    politique: "politique gouvernement",
    science: "science recherche",
    culture: "culture art",
  };
  return map[category] ?? category;
}

const WIKIMEDIA_COMMONS_URL = "https://commons.wikimedia.org/w/api.php";

const OPENVERSE_API_URL = "https://api.openverse.org/v1/images/";

async function searchOpenverse(query: string): Promise<ImageSearchResult | null> {
  try {
    const params = new URLSearchParams({
      q: query,
      page_size: "10",
      mature: "false",
    });

    const response = await fetch(`${OPENVERSE_API_URL}?${params}`, {
      headers: { "User-Agent": "BoboNews/1.0 (image-search)" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    if (!response.ok) return null;

    const data: any = await response.json();
    const results = data?.results;

    if (!results?.length) return null;

    for (const item of results) {
      const url = item.url;
      if (!url || !isImageValid(url)) continue;

      const width = item.width ?? 0;
      const height = item.height ?? 0;
      if (width && height && (width < IMAGE_MIN_WIDTH || height < IMAGE_MIN_HEIGHT)) continue;

      const creator = item.creator?.replace(/<[^>]*>/g, "").slice(0, 100) || "";
      const sourceName = item.source ?? "Openverse";
      const credit = creator ? `Photo par ${creator} / ${sourceName}` : `Openverse / ${sourceName}`;

      return {
        url,
        alt: item.title?.replace(/<[^>]*>/g, "").slice(0, 300) ?? query,
        credit,
        source: "openverse",
        width: width || undefined,
        height: height || undefined,
      };
    }

    return null;
  } catch {
    return null;
  }
}

async function searchWikimedia(query: string): Promise<ImageSearchResult | null> {
  try {
    const params = new URLSearchParams({
      action: "query",
      list: "search",
      srsearch: query,
      srnamespace: "6",
      srlimit: "10",
      format: "json",
      origin: "*",
    });

    const response = await fetch(`${WIKIMEDIA_COMMONS_URL}?${params}`, {
      headers: { "User-Agent": "BoboNews/1.0 (image-search)" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    if (!response.ok) return null;

    const data: any = await response.json();
    const pages = data?.query?.search;

    if (!pages?.length) return null;

    const imageTitles = pages
      .map((p: { title: string }) => p.title)
      .filter((t: string) => /\.(jpe?g|png|webp|gif|svg)$/i.test(t))
      .slice(0, 5);

    if (!imageTitles.length) return null;

    const imageParams = new URLSearchParams({
      action: "query",
      titles: imageTitles.join("|"),
      prop: "imageinfo",
      iiprop: "url|dimensions|extmetadata",
      iiurlwidth: "1200",
      format: "json",
      origin: "*",
    });

    const imageResponse = await fetch(`${WIKIMEDIA_COMMONS_URL}?${imageParams}`, {
      headers: { "User-Agent": "BoboNews/1.0 (image-search)" },
    });

    if (!imageResponse.ok) return null;

    const imageData: any = await imageResponse.json();
    const imagePages = imageData?.query?.pages;

    if (!imagePages) return null;

    const candidates: ImageSearchResult[] = [];

    for (const pageId of Object.keys(imagePages)) {
      const page = imagePages[pageId];
      const info = page?.imageinfo?.[0];
      if (!info?.url || !isImageValid(info.url)) continue;

      const width = info.width ?? 0;
      const height = info.height ?? 0;
      if (width < IMAGE_MIN_WIDTH || height < IMAGE_MIN_HEIGHT) continue;

      const artist = page?.imageinfo?.[0]?.extmetadata?.Artist?.value;
      const credit = artist
        ? artist.replace(/<[^>]*>/g, "").slice(0, 200)
        : undefined;

      candidates.push({
        url: info.url,
        alt: page.title?.replace(/^(File|Image):/i, "").replace(/\.\w+$/, "").replace(/_/g, " ") ?? query,
        credit: credit ? `Wikimedia Commons / ${credit}` : "Wikimedia Commons",
        source: "wikimedia",
        width,
        height,
      });
    }

    if (!candidates.length) return null;

    candidates.sort((a, b) => (b.width ?? 0) * (b.height ?? 0) - (a.width ?? 0) * (a.height ?? 0));
    return candidates[0];
  } catch {
    return null;
  }
}

const SERPER_API_URL = "https://google.serper.dev/images";

function canonicalImageUrl(value: string): string {
  try {
    const url = new URL(value);
    url.hash = "";
    for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"]) {
      url.searchParams.delete(key);
    }
    return url.toString().replace(/\/$/, "");
  } catch {
    return value.trim().toLowerCase();
  }
}

function scoreSerperCandidate(item: any, query: string): number {
  const width = Number(item.imageWidth) || 0;
  const height = Number(item.imageHeight) || 0;
  const ratio = width && height ? width / height : 0;
  const haystack = `${item.title ?? ""} ${item.source ?? ""}`.toLowerCase();
  const terms = query.toLowerCase().split(/\s+/).filter((term) => term.length > 2);
  const relevance = terms.length ? terms.filter((term) => haystack.includes(term)).length / terms.length : 0;
  const quality = Math.min(1, (width * height) / (1600 * 900));
  const landscape = ratio >= 1.3 && ratio <= 2.2 ? 1 : 0.45;
  const penalty = /logo|icon|avatar|thumbnail|watermark|illustration|stock/i.test(`${item.imageUrl ?? ""} ${item.title ?? ""}`) ? 0.35 : 0;
  return relevance * 55 + quality * 30 + landscape * 15 - penalty * 30;
}

async function searchSerper(query: string, env: any): Promise<ImageSearchResult | null> {
  const apiKey = env.SERPER_API_KEY;

  if (!apiKey || env.IMAGE_SEARCH_ENABLED === "false") return null;

  try {
    const response = await fetch(SERPER_API_URL, {
      method: "POST",
      headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ q: query, gl: "fr", hl: "fr", num: 1 }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    if (!response.ok) {
      console.error(`[ImageSearch] Serper HTTP ${response.status} for query "${query}"`);
      return null;
    }

    const data: any = await response.json();
    const items = data?.images;

    if (!items?.length) {
      console.log("[ImageSearch] Serper returned no image");
      return null;
    }

    const seen = new Set<string>();
    const ranked = items
      .filter((item: any) => item?.imageUrl)
      .filter((item: any) => {
        const key = canonicalImageUrl(item.imageUrl);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a: any, b: any) => scoreSerperCandidate(b, query) - scoreSerperCandidate(a, query));

    for (const item of ranked) {
      const link = item.imageUrl;
      if (!link || !isImageValid(link)) continue;

      const width = Number(item.imageWidth) || 0;
      const height = Number(item.imageHeight) || 0;
      if (width < IMAGE_MIN_WIDTH || height < IMAGE_MIN_HEIGHT) continue;

      return {
        url: link,
        alt: query,
        credit: item.source ? `Source : ${item.source}` : undefined,
        source: "serper",
        width: width || undefined,
        height: height || undefined,
      };
    }

    return null;
  } catch {
    return null;
  }
}

const UNSPLASH_API_URL = "https://api.unsplash.com";

async function searchUnsplash(query: string, env: any): Promise<ImageSearchResult | null> {
  const accessKey = env.UNSPLASH_ACCESS_KEY;
  if (!accessKey) return null;

  try {
    const params = new URLSearchParams({
      query,
      per_page: "5",
      orientation: "landscape",
      content_filter: "high",
    });

    const response = await fetch(`${UNSPLASH_API_URL}/search/photos?${params}`, {
      headers: {
        Authorization: `Client-ID ${accessKey}`,
        "User-Agent": "BoboNews/1.0 (image-search)",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    if (!response.ok) return null;

    const data: any = await response.json();
    const results = data?.results;

    if (!results?.length) return null;

    const result = results[0];

    return {
      url: result.urls?.regular,
      alt: result.alt_description ?? result.description ?? query,
      credit: `Photo par ${result.user?.name} sur Unsplash`,
      source: "unsplash",
      width: result.width,
      height: result.height,
    };
  } catch {
    return null;
  }
}

const PEXELS_API_URL = "https://api.pexels.com";

async function searchPexels(query: string, env: any): Promise<ImageSearchResult | null> {
  const apiKey = env.PEXELS_API_KEY;
  if (!apiKey) return null;

  try {
    const params = new URLSearchParams({
      query,
      per_page: "5",
      orientation: "landscape",
      size: "large",
    });

    const response = await fetch(`${PEXELS_API_URL}/v1/search?${params}`, {
      headers: {
        Authorization: apiKey,
        "User-Agent": "BoboNews/1.0 (image-search)",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });

    if (!response.ok) return null;

    const data: any = await response.json();
    const photos = data?.photos;

    if (!photos?.length) return null;

    const photo = photos[0];

    return {
      url: photo.src?.large2x ?? photo.src?.large ?? photo.src?.original,
      alt: photo.alt ?? query,
      credit: `Photo par ${photo.photographer} sur Pexels`,
      source: "pexels",
      width: photo.width,
      height: photo.height,
    };
  } catch {
    return null;
  }
}

export async function searchArticleImage(
  title: string,
  tags: string[] | undefined,
  category: string | undefined,
  env: any,
 options?: { preferProvider?: SearchProvider },
 ): Promise<ImageSearchResult | null> {
  // Désactivé : les recherches sont désormais centralisées dans
  // article-image-pipeline.ts, qui garantit une tentative unique par article.
  return null;

  return null;
}

// A Serper "images" hit can be a chart, a spreadsheet screenshot, a table of
// results, a dashboard or a logo just as easily as an editorial photo —
// Google Images doesn't distinguish. These candidates read fine by
// keyword/domain/size scoring but are visually wrong as an article's cover,
// so they're detected from title/URL wording before ever being downloaded.
const NON_EDITORIAL_PATTERNS = [
  /tableau/i, /classement/i, /r[ée]sultats?/i, /statistiques?/i, /spreadsheet/i,
  /excel/i, /dashboard/i, /screenshot/i, /capture[-_]?(d[ée]cran)?/i, /infographi/i,
  /graphique/i, /\bchart\b/i, /\btable\b/i, /diagramme/i, /courbe/i, /histogramme/i,
  /calendrier/i, /planning/i, /organigramme/i, /formulaire/i, /questionnaire/i,
];

export function isLikelyNonEditorialImage(candidate: { title?: string; imageUrl?: string; sourcePageUrl?: string }): boolean {
  const haystack = `${candidate.title ?? ""} ${candidate.imageUrl ?? ""} ${candidate.sourcePageUrl ?? ""}`;
  if (NON_EDITORIAL_PATTERNS.some((p) => p.test(haystack))) return true;
  return isLogoUrl(candidate.imageUrl);
}

const MIN_CANDIDATE_SCORE = -20;

export function scoreImageCandidate(
  candidate: { title: string; sourceDomain: string; sourceName: string; imageUrl: string; width: number; height: number },
  queryTerms: string[],
): number {
  let score = 0;
  const haystack = `${candidate.title} ${candidate.sourceDomain} ${candidate.sourceName}`
    .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  for (const term of queryTerms) {
    if (term.length > 2 && haystack.includes(term)) score += 15;
  }
  if (candidate.width >= 1000) score += 5;
  if (candidate.height >= 600) score += 5;
  const ratio = candidate.width && candidate.height ? candidate.width / candidate.height : 0;
  if (ratio >= 1.2 && ratio <= 2.2) score += 15; // horizontal, editorial-friendly
  else if (ratio > 0 && ratio < 0.9) score -= 20; // portrait/vertical, likely a screenshot or unusable crop
  if (isLikelyNonEditorialImage(candidate)) score -= 100;
  return score;
}

export function meetsMinimumScore(score: number): boolean {
  return score > MIN_CANDIDATE_SCORE;
}
