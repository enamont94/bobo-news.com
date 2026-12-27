import type { D1Database, ImagesBinding, R2Bucket } from "@cloudflare/workers-types";
import type { AiBinding } from "../../content/workers-ai";

export const GEMINI_ILLUSTRATION_PROVIDER = "gemini";
export const GEMINI_ILLUSTRATION_KIND = "generated";
/** Mention obligatoire, affichée sur l'image et dans la légende. */
export const AI_MENTION = "Illustration générée par intelligence artificielle — Bobo News";
export const MAX_ATTEMPTS = 3;
export const MIN_SCORE = 95;

export type IllustrationEnv = {
  DB: D1Database; MEDIA_BUCKET?: R2Bucket; IMAGES?: ImagesBinding; MEDIA_PUBLIC_URL?: string;
  AI?: AiBinding; WORKERS_AI_DAILY_NEURONS?: string;
  /** Secret du Worker : jamais exposé au site ni journalisé. */
  GEMINI_API_KEY?: string;
  /** "off" coupe la génération sans redéploiement du code. */
  GEMINI_ILLUSTRATIONS?: string;
  /** Modèles par ordre de préférence ; un modèle retiré (404) laisse place au suivant. */
  GEMINI_IMAGE_MODELS?: string;
  GEMINI_VISION_MODELS?: string;
  GEMINI_IMAGE_DAILY_USD?: string;
  GEMINI_IMAGE_MONTHLY_USD?: string;
  GEMINI_BACKFILL_DAILY_USD?: string;
  /** Part maximale d'images IA parmi les images du jour ("0.2" = 20 %). */
  AI_IMAGE_DAILY_SHARE?: string;
  /** Nombre maximal d'images IA par jour. S'il est réglé, il remplace la part ci-dessus. */
  AI_IMAGE_DAILY_MAX?: string;
  /** "on" : premier essai avec FLUX.2 sur Workers AI, essais suivants avec Gemini. */
  CLOUDFLARE_ILLUSTRATIONS?: string;
  /** Budget d'un lot de publication, à part du plafond quotidien : « jour de départ|total autorisé depuis ce jour ». */
  GEMINI_BATCH_CAP?: string;
};

export const list = (value: string | undefined, fallback: string[]) => {
  const items = (value ?? "").split(",").map((item) => item.trim()).filter(Boolean);
  return items.length ? items : fallback;
};
export const imageModels = (env: IllustrationEnv) => list(env.GEMINI_IMAGE_MODELS, ["gemini-nano-banana-3", "gemini-3-pro-image", "gemini-3.1-flash-image"]);
export const visionModels = (env: IllustrationEnv) => list(env.GEMINI_VISION_MODELS, ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash"]);

/** Prix publics d'une image 2K (USD). Modèle inconnu : tarif prudent. */
const IMAGE_USD: Record<string, number> = { "gemini-nano-banana-3": 0.0504, "gemini-3-pro-image": 0.134, "gemini-3.1-flash-image": 0.101 };
export const imageCost = (model: string) => IMAGE_USD[model] ?? 0.15;
/** Provision par appel texte ou vision (≈ 5 000 jetons lus, 800 écrits sur un modèle Flash). Estimation, pas la facture. */
export const TEXT_CALL_USD = 0.005;

const amount = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return value !== undefined && value !== "" && Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};
export const limits = (env: IllustrationEnv) => ({
  daily: amount(env.GEMINI_IMAGE_DAILY_USD, 0.85),
  monthly: amount(env.GEMINI_IMAGE_MONTHLY_USD, 27),
  backfill: amount(env.GEMINI_BACKFILL_DAILY_USD, 0.3),
  ...(env.GEMINI_BATCH_CAP ? { batch: { since: env.GEMINI_BATCH_CAP.split("|")[0], total: amount(env.GEMINI_BATCH_CAP.split("|")[1], 0) } } : {}),
});

export function geminiIllustrationsEnabled(env: IllustrationEnv) {
  return Boolean(env.GEMINI_API_KEY && env.AI && env.IMAGES && env.MEDIA_BUCKET && env.MEDIA_PUBLIC_URL) && (env.GEMINI_ILLUSTRATIONS ?? "on").toLowerCase() !== "off";
}
