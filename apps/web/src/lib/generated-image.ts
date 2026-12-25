/**
 * Illustrations générées par le Worker (apps/worker/src/media/illustration/render.ts).
 * Les déclinaisons sont rangées à côté de `article.webp` : leur adresse s'en déduit.
 */
const GENERATED = /\/gen-[0-9a-f]{16}\/article\.webp$/i;

export function isGeneratedImageUrl(url?: string | null): url is string {
  return Boolean(url && GENERATED.test(url));
}

export function generatedVariant(url: string, file: "og.jpg" | "instagram.jpg" | "story.jpg" | "thumb-800.webp" | "thumb-480.webp") {
  return url.replace(/article\.webp$/i, file);
}

export function generatedSrcSet(url?: string | null) {
  return isGeneratedImageUrl(url) ? `${generatedVariant(url, "thumb-480.webp")} 480w, ${generatedVariant(url, "thumb-800.webp")} 800w, ${url} 1200w` : undefined;
}
