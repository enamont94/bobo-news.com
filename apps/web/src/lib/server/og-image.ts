export type OgImageResult = {
  url: string;
  alt: string;
  source: "og" | "twitter" | "meta";
  width?: number;
  height?: number;
};

const IMAGE_EXT_RE = /\.(jpe?g|png|gif|webp|avif|svg)(\?|$)/i;
const MIN_WIDTH = 200;
const MIN_HEIGHT = 200;
const BLOCKED_PATTERNS = [
  /logo/i,
  /favicon/i,
  /pixel/i,
  /tracking/i,
  /spacer/i,
  /blank/i,
  /placeholder/i,
  /banner/i,
];

function isLikelyValid(src: string): boolean {
  if (BLOCKED_PATTERNS.some((p) => p.test(src))) return false;
  if (!/^https:\/\//i.test(src)) return false;
  if (!IMAGE_EXT_RE.test(src) && !src.includes("image")) return false;
  return true;
}

export async function extractOpenGraphImage(sourceUrl: string): Promise<OgImageResult | null> {
  if (!sourceUrl || !/^https?:\/\//i.test(sourceUrl)) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(sourceUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "BoboNews/1.0 (image-resolver)" },
    });
    clearTimeout(timeout);

    if (!response.ok) return null;

    const html = await response.text();

    const results: Array<{ url: string; priority: number; source: OgImageResult["source"]; alt: string }> = [];

    // og:image
    const ogMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']\s*\/?>/i);
    if (ogMatch) {
      const url = resolveUrl(ogMatch[1], sourceUrl);
      if (url && isLikelyValid(url)) {
        results.push({ url, priority: 3, source: "og", alt: "" });
      }
    }

    // twitter:image
    const twMatch = html.match(/<meta\s+name=["']twitter:image["']\s+content=["']([^"']+)["']\s*\/?>/i);
    if (twMatch) {
      const url = resolveUrl(twMatch[1], sourceUrl);
      if (url && isLikelyValid(url)) {
        results.push({ url, priority: 2, source: "twitter", alt: "" });
      }
    }

    // og:image:alt
    const ogAltMatch = html.match(/<meta\s+property=["']og:image:alt["']\s+content=["']([^"']+)["']\s*\/?>/i);
    const ogAlt = ogAltMatch?.[1] ?? "";

    // og:image:width / height
    const ogWMatch = html.match(/<meta\s+property=["']og:image:width["']\s+content=["'](\d+)["']\s*\/?>/i);
    const ogHMatch = html.match(/<meta\s+property=["']og:image:height["']\s+content=["'](\d+)["']\s*\/?>/i);
    const width = ogWMatch ? parseInt(ogWMatch[1], 10) : undefined;
    const height = ogHMatch ? parseInt(ogHMatch[1], 10) : undefined;

    if (width && height && (width < MIN_WIDTH || height < MIN_HEIGHT)) return null;

    if (results.length === 0) return null;

    results.sort((a, b) => b.priority - a.priority);
    const best = results[0];

    return {
      url: best.url,
      alt: ogAlt || best.alt,
      source: best.source,
      width,
      height,
    };
  } catch {
    return null;
  }
}

function resolveUrl(href: string, base: string): string {
  try {
    return new URL(href, base).href;
  } catch {
    return href;
  }
}
