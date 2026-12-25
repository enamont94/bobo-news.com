import type { ImagesBinding, R2Bucket } from "@cloudflare/workers-types";
import { AI_LABEL_BADGE } from "../ai-label.generated";
import { BRAND_CATEGORY_BADGES, BRAND_LOGO_BADGE } from "../brand-assets.generated";
import { BRAND_HEIGHT, BRAND_LAYOUT, BRAND_WIDTH, brandCategorySlug } from "../brand-layout";
import { AI_MENTION_BLOCK, AI_MENTION_LINE } from "./ai-mention.generated";
import { fromBase64 } from "./gemini-client";

type Badge = { png: string; width: number; height: number };
type Variant = {
  file: string; width: number; height: number; format: "image/webp" | "image/jpeg"; quality: number;
  /** Position du logo et de la rubrique ; absente sur les miniatures (illisibles à cette taille). */
  brand?: { left: number; right: number; logoTop: number; categoryTop: number };
  label: Badge; labelBottom: number; labelWidth?: number;
};
const HEADER = { left: BRAND_LAYOUT.logoLeft, right: BRAND_LAYOUT.categoryRight, logoTop: BRAND_LAYOUT.logoTop, categoryTop: BRAND_LAYOUT.categoryTop };

/**
 * Déclinaisons d'une illustration. Le site déduit les miniatures de l'adresse de
 * `article.webp` (apps/web/src/lib/generated-image.ts) : garder les noms synchronisés.
 * Stories/TikTok : logo et mention hors des zones couvertes par l'interface.
 */
export const VARIANTS: Variant[] = [
  { file: "article.webp", width: BRAND_WIDTH, height: BRAND_HEIGHT, format: "image/webp", quality: 84, brand: HEADER, label: AI_MENTION_LINE, labelBottom: 14 },
  { file: "og.jpg", width: 1200, height: 630, format: "image/jpeg", quality: 86, brand: HEADER, label: AI_MENTION_LINE, labelBottom: 14 },
  { file: "instagram.jpg", width: 1080, height: 1350, format: "image/jpeg", quality: 88, brand: { left: 36, right: 36, logoTop: 40, categoryTop: 47 }, label: AI_MENTION_BLOCK, labelBottom: 40 },
  { file: "story.jpg", width: 1080, height: 1920, format: "image/jpeg", quality: 88, brand: { left: 44, right: 44, logoTop: 270, categoryTop: 277 }, label: AI_MENTION_BLOCK, labelBottom: 400 },
  { file: "studio.jpg", width: 1600, height: 900, format: "image/jpeg", quality: 88, label: AI_MENTION_LINE, labelBottom: 18 },
  { file: "thumb-800.webp", width: 800, height: 450, format: "image/webp", quality: 80, label: AI_LABEL_BADGE, labelBottom: 6 },
  { file: "thumb-480.webp", width: 480, height: 270, format: "image/webp", quality: 78, label: AI_LABEL_BADGE, labelBottom: 2, labelWidth: 200 },
];

const stream = (bytes: ArrayBuffer | Uint8Array) => new Response(bytes).body as unknown as ReadableStream<Uint8Array>;

/** Copie réduite envoyée aux contrôleurs, sans signature (le logo ne doit pas fausser la recherche de texte). */
export async function reviewCopy(images: ImagesBinding, raw: ArrayBuffer | Uint8Array): Promise<{ bytes: ArrayBuffer; mimeType: string }> {
  const output = await images.input(stream(raw)).transform({ width: 1280 }).output({ format: "image/jpeg", quality: 85 });
  return { bytes: await output.response().arrayBuffer(), mimeType: "image/jpeg" };
}

/** Largeur minimale (toutes les déclinaisons 16:9 en réduction) et rapport 16:9 réellement respectés. */
export async function formatDefect(images: ImagesBinding, raw: ArrayBuffer | Uint8Array): Promise<string | null> {
  const info = await images.info(stream(raw));
  if (!("width" in info)) return "FORMAT_UNREADABLE";
  const ratio = info.width / info.height;
  return info.width < 1600 ? `FORMAT_WIDTH_${info.width}` : ratio < 1.65 || ratio > 1.9 ? `FORMAT_RATIO_${ratio.toFixed(2)}` : null;
}

export async function renderVariant(images: ImagesBinding, raw: ArrayBuffer | Uint8Array, category: string | null, variant: Variant): Promise<ArrayBuffer> {
  let image = images.input(stream(raw)).transform({ width: variant.width, height: variant.height, fit: "cover", gravity: variant.width >= variant.height ? "center" : "auto" });
  if (variant.brand) {
    const badge = BRAND_CATEGORY_BADGES[brandCategorySlug(category)];
    image = image
      .draw(stream(fromBase64(BRAND_LOGO_BADGE.png)), { top: variant.brand.logoTop, left: variant.brand.left })
      .draw(stream(fromBase64(badge.png)), { top: variant.brand.categoryTop, right: variant.brand.right });
  }
  const labelWidth = variant.labelWidth ?? variant.label.width;
  const label = stream(fromBase64(variant.label.png));
  image = image.draw(variant.labelWidth ? images.input(label).transform({ width: labelWidth }) : label, { bottom: variant.labelBottom, left: Math.round((variant.width - labelWidth) / 2) });
  const bytes = await (await image.output({ format: variant.format, quality: variant.quality })).response().arrayBuffer();
  if (!bytes.byteLength) throw new Error(`RENDER_EMPTY_${variant.file}`);
  return bytes;
}

/** Produit et range toutes les déclinaisons. Une seule manque : aucune n'est publiée. */
export async function storeVariants(env: { IMAGES: ImagesBinding; MEDIA_BUCKET: R2Bucket }, raw: ArrayBuffer | Uint8Array, category: string | null, prefix: string) {
  let article: ArrayBuffer | null = null;
  for (const variant of VARIANTS) {
    const bytes = await renderVariant(env.IMAGES, raw, category, variant);
    await env.MEDIA_BUCKET.put(`${prefix}/${variant.file}`, bytes, { httpMetadata: { contentType: variant.format, cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { ai_generated: "true" } });
    article ??= bytes;
  }
  return article!;
}
