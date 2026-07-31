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
  source: "openverse" | "google" | "unsplash" | "pexels" | "wikimedia";
  width?: number;
  height?: number;
};

type SearchProvider = "openverse" | "google" | "unsplash" | "pexels" | "wikimedia";

const BLOCKED_IMAGE_DOMAINS = [
  "lemonde.fr",
  "france24.com",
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
  "x.com",
  "twitter.com",
  "francetv.info",
  "francetv.fr",
  "tf1.fr",
  "lci.fr",
  "lefigaro.fr",
  "liberation.fr",
  "ouest-france.fr",
  "sudouest.fr",
  "lacroix.com",
  "mediapart.fr",
  "lexpress.fr",
  "lepoint.fr",
  "lesechos.fr",
  "latribune.fr",
  "futura-sciences.com",
];

export function isFromBlockedDomain(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return BLOCKED_IMAGE_DOMAINS.some((domain) => hostname === domain || hostname.endsWith("." + domain));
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

function buildSearchQuery(title: string, tags?: string[], category?: string): string {
  const parts: string[] = [];
  if (title) parts.push(title.replace(/[^\w\s-]/g, "").slice(0, 100));
  if (tags?.length) parts.push(tags.slice(0, 3).join(" "));
  if (category) parts.push(newsCategoryToSearchTerm(category));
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

const GOOGLE_API_URL = "https://www.googleapis.com/customsearch/v1";

async function searchGoogle(query: string, env: any): Promise<ImageSearchResult | null> {
  const apiKey = env.GOOGLE_CSE_API_KEY;
  const cx = env.GOOGLE_CSE_CX;

  if (!apiKey || !cx) return null;

  try {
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
      headers: { "User-Agent": "BoboNews/1.0 (image-search)" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });

    if (!response.ok) {
      let detail = "";
      try {
        const payload = await response.clone().json() as { error?: { message?: string } };
        detail = payload.error?.message ? ` (${payload.error.message})` : "";
      } catch {
        // Do not make diagnostics depend on a JSON error body.
      }
      console.error(`[ImageSearch] Google HTTP ${response.status}${detail} — vérifier GOOGLE_CSE_API_KEY, GOOGLE_CSE_CX, les restrictions serveur et le quota.`);
      return null;
    }

    const data: any = await response.json();
    const items = data?.items;

    if (!items?.length) {
      console.log("[ImageSearch] Google returned no image");
      return null;
    }

    for (const item of items) {
      const link = item.link;
      if (!link || !isImageValid(link)) continue;

      const width = parseInt(item.image?.width, 10) || 0;
      const height = parseInt(item.image?.height, 10) || 0;
      if (width < IMAGE_MIN_WIDTH || height < IMAGE_MIN_HEIGHT) continue;

      return {
        url: link,
        alt: item.title?.slice(0, 300) ?? query,
        credit: item.image?.contextLink ? `Source: ${new URL(item.image.contextLink).hostname}` : undefined,
        source: "google",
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
  const query = buildSearchQuery(title, tags, category);
  if (!query) return null;
  const queryVariants = Array.from(new Set([
    query,
    [title.replace(/[^\w\s-]/g, "").split(/\s+/).slice(0, 8).join(" "), ...(tags ?? []).slice(0, 2), category ? newsCategoryToSearchTerm(category) : ""].filter(Boolean).join(" ").slice(0, 180),
    [category ? newsCategoryToSearchTerm(category) : "", ...(tags ?? []).slice(0, 2)].filter(Boolean).join(" ").slice(0, 120),
  ].filter(Boolean)));

  const PROVIDERS: Array<{
    name: SearchProvider;
    search: (query: string, env: any) => Promise<ImageSearchResult | null>;
    enabled: (env: any) => boolean;
  }> = [
    {
      name: "openverse",
      search: (q) => searchOpenverse(q),
      enabled: () => true,
    },
    {
      name: "google",
      search: searchGoogle,
      enabled: (env) => Boolean(env.GOOGLE_CSE_API_KEY && env.GOOGLE_CSE_CX),
    },
    {
      name: "unsplash",
      search: searchUnsplash,
      enabled: (env) => Boolean(env.UNSPLASH_ACCESS_KEY),
    },
    {
      name: "pexels",
      search: searchPexels,
      enabled: (env) => Boolean(env.PEXELS_API_KEY),
    },
    {
      name: "wikimedia",
      search: (q) => searchWikimedia(q),
      enabled: () => true,
    },
  ];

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
      if (!provider.enabled(env)) continue;

      const result = await provider.search(candidateQuery, env);
      if (result) return result;
    }
  }

  return null;
}
