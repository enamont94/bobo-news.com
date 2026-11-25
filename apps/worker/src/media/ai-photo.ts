import type { D1Database, R2Bucket } from "@cloudflare/workers-types";
import { canSpendNeurons, neuronsUsedToday, recordNeurons, type AiBinding } from "../content/workers-ai";
import { convertToWebp, hashBytes } from "./remote-image";
import { EDITORIAL_VISUAL_KIND } from "./editorial-visual";

/**
 * Image générée par IA (Cloudflare Workers AI, modèle FLUX.1 schnell), utilisée
 * uniquement quand aucune photo trouvée sur internet n'a pu être retenue —
 * en pratique quand le quota de recherche du jour est épuisé.
 *
 * L'image est toujours signalée comme générée (crédit et texte alternatif) :
 * elle illustre le sujet, elle ne documente pas l'événement.
 */

export const AI_PHOTO_PROVIDER = "bobo-ai";
export const AI_PHOTO_MODEL = "@cf/black-forest-labs/flux-1-schnell";
export const AI_PHOTO_CREDIT = "Illustration générée par IA pour Bobo News";
/** 1024×1024 = 4 tuiles 512² (4,8 neurones chacune) + 6 pas (9,6 neurones chacun) ≈ 77 neurones. */
export const AI_PHOTO_NEURONS = 80;
const STEPS = 6;

type AiPhotoEnv = {
  DB: D1Database; AI?: AiBinding; IMAGES?: ImagesBinding; MEDIA_BUCKET?: R2Bucket; MEDIA_PUBLIC_URL?: string;
  WORKERS_AI_DAILY_NEURONS?: string;
};

/** Prompt photo-réaliste, sans texte ni logo, à partir de l'image_prompt rédactionnel ou du titre. */
export function buildAiPhotoPrompt(article: { title: string; excerpt?: string | null; summary?: string | null; imagePrompt?: string | null }): string {
  const subject = (article.imagePrompt?.trim() || [article.title, article.excerpt ?? article.summary ?? ""].filter(Boolean).join(". "))
    .replace(/\s+/g, " ").trim().slice(0, 600);
  return `Editorial news photograph, realistic, natural light, horizontal 16:9 framing. Subject: ${subject}. No text, no letters, no caption, no logo, no watermark, no brand, no recognizable real person's face.`;
}

function decodeBase64(value: string): ArrayBuffer {
  const binary = atob(value.replace(/^data:image\/\w+;base64,/, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/** Les sorties FLUX sont un objet { image: base64 } ; certaines versions renvoient un flux binaire. */
async function imageBytes(output: unknown): Promise<ArrayBuffer> {
  if (output && typeof output === "object" && typeof (output as { image?: unknown }).image === "string") return decodeBase64((output as { image: string }).image);
  if (output instanceof ReadableStream) return new Response(output).arrayBuffer();
  if (output instanceof ArrayBuffer) return output;
  if (output instanceof Uint8Array) return output.slice().buffer;
  throw new Error("AI_PHOTO_EMPTY_OUTPUT");
}

/**
 * Génère l'image, la range dans la médiathèque (R2 + media_assets) et l'associe
 * à l'article. Lève une erreur si l'IA est indisponible ou son quota épuisé :
 * l'appelant retombe alors sur le visuel typographique.
 */
export async function assignAiPhoto(env: AiPhotoEnv, table: "articles" | "article_drafts", articleId: string | number, article: { title: string; category?: string | null; excerpt?: string | null; summary?: string | null; imagePrompt?: string | null }) {
  if (!env.AI) throw new Error("AI_PHOTO_NOT_CONFIGURED");
  if (!env.IMAGES || !env.MEDIA_BUCKET || !env.MEDIA_PUBLIC_URL) throw new Error("MEDIA_STORAGE_NOT_CONFIGURED");
  const budget = await neuronsUsedToday(env.DB);
  if (budget.exhausted || !canSpendNeurons(budget.used, AI_PHOTO_NEURONS, "assist", Number(env.WORKERS_AI_DAILY_NEURONS) || 10_000)) throw new Error("AI_PHOTO_QUOTA");
  const prompt = buildAiPhotoPrompt(article);
  let output: unknown;
  try {
    output = await env.AI.run(AI_PHOTO_MODEL, { prompt, steps: STEPS });
    await recordNeurons(env.DB, "photo_generation", AI_PHOTO_NEURONS, true);
  } catch (error) {
    await recordNeurons(env.DB, "photo_generation", AI_PHOTO_NEURONS, false, /4006|quota|neurons/i.test(String(error)));
    throw new Error(`AI_PHOTO_FAILED: ${error instanceof Error ? error.message.slice(0, 120) : "unknown"}`);
  }
  const raw = await imageBytes(output);
  const image = await convertToWebp(env.IMAGES, { bytes: raw, mimeType: "image/jpeg", extension: "jpg", width: 0, height: 0, sha256: await hashBytes(raw), sizeBytes: raw.byteLength });
  const key = `articles/${articleId}/ai-${image.sha256.slice(0, 16)}.webp`;
  await env.MEDIA_BUCKET.put(key, image.bytes, { httpMetadata: { contentType: image.mimeType, cacheControl: "public, max-age=31536000, immutable" }, customMetadata: { provider: AI_PHOTO_PROVIDER, rightsStatus: "authorized" } });
  const publicUrl = `${env.MEDIA_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
  const mediaId = `media_${crypto.randomUUID().replace(/-/g, "")}`;
  const alt = `Illustration générée par IA : ${article.title}`;
  await env.DB.prepare(`INSERT INTO media_assets (id, original_source_url, original_source_domain, original_provider, original_result_id, storage_provider, storage_key_article, public_url_article, mime_type, extension, width, height, aspect_ratio, size_bytes, sha256_hash, title, alt_text, credit, copyright_notice, search_query, normalized_search_query, category, rights_status, validation_status)
    VALUES (?, ?, 'bobo-news.com', ?, ?, 'r2', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'authorized', 'validated')`)
    .bind(mediaId, publicUrl, AI_PHOTO_PROVIDER, AI_PHOTO_MODEL, key, publicUrl, image.mimeType, image.extension, image.width, image.height, image.width / image.height, image.sizeBytes, image.sha256, article.title, alt, AI_PHOTO_CREDIT, "Image générée par IA pour Bobo News — usage libre sur bobo-news.com", prompt.slice(0, 500), prompt.slice(0, 500).toLowerCase(), article.category ?? null).run();
  await env.DB.prepare(`UPDATE ${table} SET image_url = ?, featured_image_url = ?, featured_image_media_id = ?, image_alt = ?, image_credit = ?, image_source = 'Bobo News (IA)',
      image_kind = '${EDITORIAL_VISUAL_KIND}', image_search_provider = '${AI_PHOTO_PROVIDER}', image_strategy = 'v4', image_status = 'ready', image_search_status = 'ready', image_search_completed = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
    .bind(publicUrl, publicUrl, mediaId, alt, AI_PHOTO_CREDIT, articleId).run();
  return { mediaId, publicUrl };
}
