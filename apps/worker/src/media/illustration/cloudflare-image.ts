import { canCall } from "../../content/ai-providers";
import { canSpendNeurons, neuronsUsedToday, recordNeurons } from "../../content/workers-ai";
import type { Brief } from "./brief";
import { limits, type IllustrationEnv } from "./config";
import { EngineUnavailableError, fromBase64 } from "./gemini-client";
import { adjustSpend, readEngineBreaker, reserveSpend } from "./store";

/** Générateur moins cher et rapide, utilisé en premier ; les images passent par les mêmes contrôles que celles de Gemini. */
export const CLOUDFLARE_IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-9b";
/** Tarif public : 0,015 $ par image + 0,002 $ par tuile de 512 px (1920×1088 ≈ 8 tuiles), arrondi au-dessus. */
export const CLOUDFLARE_IMAGE_USD = 0.035;
const NEURONS = 3_200;

/** Consigne courte : ce modèle recopie dans l'image les longs textes qu'on lui donne. */
export function buildShortPrompt(brief: Brief, feedback: string[] = []): string {
  return [
    "Photorealistic colour editorial photograph for a serious news site, professional camera, natural light, true materials, realistic depth of field.",
    brief.photoPrompt?.slice(0, 900) || brief.visualSubject,
    brief.mustShow.length ? `Clearly visible: ${brief.mustShow.join("; ")}.` : "",
    brief.treatment === "conceptual" ? "Quiet generic scene or still life, not the reported event. No people unless seen from behind." : "Generic scene. No recognisable real person.",
    "One dominant subject in the central third, calm top corners and bottom edge.",
    "Every label, screen, sign, board, banner and document is blank or out of focus: no letters, numbers, code, logos, team crests or watermarks.",
    feedback.length ? `Avoid: ${feedback.join("; ").slice(0, 400)}` : "",
  ].filter(Boolean).join(" ").slice(0, 2000);
}

export const cloudflareImagesEnabled = (env: IllustrationEnv) => Boolean(env.AI) && (env.CLOUDFLARE_ILLUSTRATIONS ?? "").toLowerCase() === "on";

export async function cloudflareImage(env: IllustrationEnv, prompt: string, options: { backfill: boolean }) {
  // Même plafond mensuel et quotidien que Gemini : un seul budget pour toutes les images IA.
  // Gemini note chaque image : en pause, il ne pourrait pas la valider, inutile de la payer.
  const breaker = await readEngineBreaker(env.DB);
  if (!canCall(breaker)) throw new EngineUnavailableError(`GEMINI_PAUSED ${breaker.lastError ?? ""}`.trim());
  const used = await neuronsUsedToday(env.DB);
  if (used.exhausted || !canSpendNeurons(used.used, NEURONS, "review", Number(env.WORKERS_AI_DAILY_NEURONS) || 10_000)) throw new EngineUnavailableError("CLOUDFLARE_IMAGE_QUOTA");
  const caps = limits(env); caps.daily *= 0.9; caps.monthly *= 0.9; // le reste est gardé pour les contrôles
  if (!(await reserveSpend(env.DB, CLOUDFLARE_IMAGE_USD, caps, options.backfill))) throw new EngineUnavailableError("CLOUDFLARE_IMAGE_BUDGET_REACHED");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const form = new FormData();
    for (const [name, value] of Object.entries({ prompt, width: "1920", height: "1088" })) form.append(name, value);
    const encoded = new Response(form);
    const output = await Promise.race([
      env.AI!.run(CLOUDFLARE_IMAGE_MODEL, { multipart: { body: encoded.body, contentType: encoded.headers.get("content-type") } }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("TIMEOUT")), 60_000); }),
    ]) as { image?: string };
    if (!output?.image) throw new Error("EMPTY");
    const bytes = fromBase64(output.image);
    await recordNeurons(env.DB, "illustration_image", NEURONS, true);
    return { bytes, mimeType: bytes[0] === 0x89 ? "image/png" : bytes[0] === 0x52 ? "image/webp" : "image/jpeg", model: CLOUDFLARE_IMAGE_MODEL, cost: CLOUDFLARE_IMAGE_USD, refusal: null };
  } catch (error) {
    const message = String((error as Error)?.message ?? error);
    if (message !== "TIMEOUT") await adjustSpend(env.DB, -CLOUDFLARE_IMAGE_USD, options.backfill, Boolean(env.GEMINI_BATCH_CAP)); // aucune image livrée
    throw new EngineUnavailableError(`CLOUDFLARE_IMAGE_ERROR ${message.slice(0, 160)}`);
  } finally { if (timer) clearTimeout(timer); }
}
