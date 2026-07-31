import { unstable_cache } from "next/cache";

export type ImageSearchResult = {
  url: string;
  alt: string;
  credit?: string;
  source: "google" | "unsplash" | "pexels" | "wikimedia";
  width?: number;
  height?: number;
  thumbnailUrl?: string;
};

type SearchProvider = "google" | "unsplash" | "pexels" | "wikimedia";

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
  return true;
}

function buildSearchQuery(title: string, tags?: string[], category?: string): string {
  const stopWords = new Set(["avec", "dans", "pour", "après", "apres", "face", "avant", "entre", "plus", "sans", "sous", "vers", "leur", "cette", "mais", "les", "des", "une", "un", "le", "la", "de", "du", "et", "en", "au", "aux"]);
  const titleTerms = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9\s-]/g, " ").split(/\s+/).filter((term) => term.length > 2 && !stopWords.has(term.toLowerCase())).slice(0, 4);
  const tagTerms = (tags ?? []).flatMap((tag) => tag.split(/\s+/)).filter((term) => term.length > 2 && !stopWords.has(term.toLowerCase())).slice(0, 2);
  const categoryTerm = category ? newsCategoryToSearchTerm(category).split(/\s+/).slice(0, 2) : [];
  return [...titleTerms, ...tagTerms, ...categoryTerm].slice(0, 7).join(" ").slice(0, 140);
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

async function searchWikimedia(query: string): Promise<ImageSearchResult | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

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
      signal: controller.signal,
      headers: { "User-Agent": "BoboNews/1.0 (image-search)" },
    });
    clearTimeout(timeout);

    if (!response.ok) return null;

    const data = await response.json();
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

    const imageData = await imageResponse.json();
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

const GOOGLE_API_URL = "https://www.googleapis.com/customsearch/v1";

async function searchGoogle(query: string): Promise<ImageSearchResult | null> {
  const apiKey = process.env.GOOGLE_CSE_API_KEY;
  const cx = process.env.GOOGLE_CSE_CX;
  const enabled = process.env.ENABLE_GOOGLE_CSE === "true";

  if (!apiKey || !cx || !enabled) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

    const params = new URLSearchParams({
      key: apiKey,
      cx,
      q: query,
      searchType: "image",
      imgSize: "large",
      num: "5",
      safe: "active",
      rights: "cc_publicdomain,cc_attribute,cc_sharealike",
    });

    const response = await fetch(`${GOOGLE_API_URL}?${params}`, {
      signal: controller.signal,
      headers: { "User-Agent": "BoboNews/1.0 (image-search)" },
    });
    clearTimeout(timeout);

    if (!response.ok) {
      if (response.status === 403 || response.status === 429) {
        let detail = "";
        try {
          const payload = await response.clone().json() as { error?: { message?: string } };
          detail = payload.error?.message ? ` (${payload.error.message})` : "";
        } catch {
          // The response body is optional; never expose credentials in logs.
        }
        console.warn(`[Bobo News image search] Google API ${response.status} for query "${query}"${detail} — clé, CX, restriction serveur ou quota à vérifier.`);
      }
      return null;
    }

    const data = await response.json();
    const items = data?.items;

    if (!items?.length) return null;

    for (const item of items) {
      const link = item.link;
      const thumbnailLink = item.image?.thumbnailLink;
      if (!link || !isImageValid(link)) continue;

      const width = parseInt(item.image?.width, 10) || 0;
      const height = parseInt(item.image?.height, 10) || 0;
      if (width < IMAGE_MIN_WIDTH || height < IMAGE_MIN_HEIGHT) continue;

      return {
        // Google’s thumbnailLink is used first: it is optimized for delivery
        // and avoids the hotlink failures common with the original source URL.
        url: thumbnailLink && /^https:\/\//i.test(thumbnailLink) ? thumbnailLink : link,
        alt: item.title?.slice(0, 300) ?? query,
        credit: item.image?.contextLink ? `Source: ${new URL(item.image.contextLink).hostname}` : undefined,
        source: "google",
        width: width || undefined,
        height: height || undefined,
        thumbnailUrl: thumbnailLink,
      };
    }

    return null;
  } catch {
    return null;
  }
}

const cachedGoogleSearch = unstable_cache(
  async (query: string) => searchGoogle(query),
  ["bobo-news-google-image-search"],
  { revalidate: 60 * 60 * 24 },
);

const UNSPLASH_API_URL = "https://api.unsplash.com";

async function searchUnsplash(query: string): Promise<ImageSearchResult | null> {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY;
  if (!accessKey) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

    const params = new URLSearchParams({
      query,
      per_page: "5",
      orientation: "landscape",
      content_filter: "high",
    });

    const response = await fetch(`${UNSPLASH_API_URL}/search/photos?${params}`, {
      signal: controller.signal,
      headers: {
        Authorization: `Client-ID ${accessKey}`,
        "User-Agent": "BoboNews/1.0 (image-search)",
      },
    });
    clearTimeout(timeout);

    if (!response.ok) return null;

    const data = await response.json();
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

async function searchPexels(query: string): Promise<ImageSearchResult | null> {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

    const params = new URLSearchParams({
      query,
      per_page: "5",
      orientation: "landscape",
      size: "large",
    });

    const response = await fetch(`${PEXELS_API_URL}/v1/search?${params}`, {
      signal: controller.signal,
      headers: {
        Authorization: apiKey,
        "User-Agent": "BoboNews/1.0 (image-search)",
      },
    });
    clearTimeout(timeout);

    if (!response.ok) return null;

    const data = await response.json();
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

const PROVIDERS: Array<{ name: SearchProvider; search: (query: string) => Promise<ImageSearchResult | null>; enabled: () => boolean }> = [
  {
    name: "google",
    search: searchGoogle,
    enabled: () => Boolean(
      process.env.ENABLE_GOOGLE_CSE === "true" &&
      process.env.GOOGLE_CSE_API_KEY &&
      process.env.GOOGLE_CSE_CX,
    ),
  },
  {
    name: "unsplash",
    search: searchUnsplash,
    enabled: () => Boolean(process.env.UNSPLASH_ACCESS_KEY),
  },
  {
    name: "pexels",
    search: searchPexels,
    enabled: () => Boolean(process.env.PEXELS_API_KEY),
  },
  {
    name: "wikimedia",
    search: searchWikimedia,
    enabled: () => true,
  },
];

export async function searchArticleImage(
  title: string,
  tags?: string[],
  category?: string,
  options?: { preferProvider?: SearchProvider },
): Promise<ImageSearchResult | null> {
  const query = buildSearchQuery(title, tags, category);
  if (!query) return null;
  const queryVariants = Array.from(new Set([
    query,
    [title.replace(/[^\w\s-]/g, "").split(/\s+/).slice(0, 8).join(" "), ...(tags ?? []).slice(0, 2), category ? newsCategoryToSearchTerm(category) : ""].filter(Boolean).join(" ").slice(0, 180),
    [category ? newsCategoryToSearchTerm(category) : "", ...(tags ?? []).slice(0, 2)].filter(Boolean).join(" ").slice(0, 120),
  ].filter(Boolean)));

  const ordered = [...PROVIDERS];

  if (options?.preferProvider) {
    const preferred = ordered.findIndex((p) => p.name === options.preferProvider);
    if (preferred > 0) {
      const [item] = ordered.splice(preferred, 1);
      ordered.unshift(item);
    }
  }

  for (const candidateQuery of queryVariants) {
    for (const provider of ordered) {
      if (!provider.enabled()) continue;

      const result = provider.name === "google" ? await cachedGoogleSearch(candidateQuery) : await provider.search(candidateQuery);
      if (result) return result;
    }
  }

  return null;
}

export function isImageSearchConfigured(): boolean {
  return PROVIDERS.some((p) => p.enabled());
}
