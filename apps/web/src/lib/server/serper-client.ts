import type { ImageCandidate } from "./image-search.types";
import type { ImageProvider } from "./image-provider";

const ENDPOINT = "https://google.serper.dev/images";

type RawImage = {
  title?: string; imageUrl?: string; thumbnailUrl?: string; imageWidth?: number; imageHeight?: number;
  source?: string; domain?: string; link?: string; position?: number; copyright?: string; creator?: string; credit?: string;
};

export async function fetchSerperImages(query: string, num = 10): Promise<{ status: number; images: RawImage[] }> {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) throw new Error("SERPER_API_KEY_MISSING");

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ q: query, gl: "fr", hl: "fr", num }),
        cache: "no-store",
        signal: AbortSignal.timeout(Number(process.env.SERPER_TIMEOUT_MS ?? 8000)),
      });
      const payload = await response.json().catch(() => ({})) as { images?: RawImage[] };
      if (response.ok) return { status: response.status, images: Array.isArray(payload.images) ? payload.images : [] };
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === 2) throw Object.assign(new Error(`SERPER_HTTP_${response.status}`), { status: response.status });
      lastError = new Error(`SERPER_HTTP_${response.status}`);
    } catch (error) {
      lastError = error;
      const status = (error as { status?: number }).status;
      if (status && status < 500 && status !== 429) throw error;
      if (attempt === 2) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt + Math.random() * 150));
  }
  throw lastError instanceof Error ? lastError : new Error("SERPER_REQUEST_FAILED");
}

export function mapSerperImage(raw: RawImage, query: string): ImageCandidate | null {
  if (!raw.imageUrl || !raw.link || !raw.domain) return null;
  return {
    query, title: raw.title ?? query, imageUrl: raw.imageUrl, thumbnailUrl: raw.thumbnailUrl ?? raw.imageUrl,
    sourcePageUrl: raw.link, sourceDomain: raw.domain, sourceName: raw.source ?? raw.domain,
    width: Number(raw.imageWidth ?? 0), height: Number(raw.imageHeight ?? 0), provider: "serper",
    providerPosition: Number(raw.position ?? 0), relevanceScore: 0, technicalScore: 0,
    sourceTrustScore: 0, validationStatus: "pending", rightsStatus: "pending_review",
    copyrightNotice: raw.copyright, creator: raw.creator, credit: raw.credit, retrievedAt: new Date(),
  };
}

export const serperImageProvider: ImageProvider = {
  name: "serper",
  async search(query, limit) {
    const response = await fetchSerperImages(query, limit);
    return {
      status: response.status,
      candidates: response.images.map((image) => mapSerperImage(image, query)).filter((image): image is ImageCandidate => image !== null),
    };
  },
};
