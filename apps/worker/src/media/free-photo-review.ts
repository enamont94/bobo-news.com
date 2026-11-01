import type { D1Database } from "@cloudflare/workers-types";
import { recordLlmCall } from "../content/model-router";
import type { PhotoReview } from "./photo-review";

type CatalogModel = { id?: string; pricing?: { prompt?: string; completion?: string; image?: string }; architecture?: { input_modalities?: string[]; output_modalities?: string[] } };

/** Never use paid routing or a text-only model for a visual verdict. */
export function freeVisionModels(models: CatalogModel[]): string[] {
  return models.filter(model => model.id?.endsWith(":free") && !/safety|guard|embed|ocr|reasoning|note-preview/i.test(model.id) && model.pricing?.prompt === "0" && model.pricing.completion === "0"
    && (!model.pricing.image || Number(model.pricing.image) === 0)
    && model.architecture?.input_modalities?.includes("image") && model.architecture.output_modalities?.includes("text"))
    .sort((a,b) => Number(!a.id?.includes("gemma-4-31b")) - Number(!b.id?.includes("gemma-4-31b")) || Number(!a.id?.includes("gemma-4")) - Number(!b.id?.includes("gemma-4")))
    .map(model => model.id!).slice(0, 3);
}

let cached: { expires: number; models: string[] } | undefined;
async function discover() {
  if (cached && cached.expires > Date.now()) return cached.models;
  const response = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("CATALOG_UNAVAILABLE");
  const payload = await response.json() as { data?: CatalogModel[] };
  const models = freeVisionModels(payload.data ?? []);
  cached = { expires: Date.now() + 60 * 60_000, models };
  return models;
}

export async function reviewWithFreeProvider(env: { DB: D1Database; OPENROUTER_API_KEY?: string }, messages: unknown[], parse: (output: unknown) => PhotoReview, originalReason: string): Promise<PhotoReview> {
  const unavailable = (reason: string): PhotoReview => ({ accepted: false, reason, unavailable: true });
  if (!env.OPENROUTER_API_KEY) return unavailable(originalReason);
  try {
    const models = await discover();
    for (const model of models.slice(0, 2)) {
      const start = Date.now();
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST", headers: { authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "content-type": "application/json", "HTTP-Referer": "https://bobo-news.com", "X-Title": "BoboNews photo review" },
        body: JSON.stringify({ model, messages, max_tokens: 300, temperature: 0, stream: false, provider: { max_price: { prompt: 0, completion: 0 } } }), signal: AbortSignal.timeout(25000),
      });
      if (!response.ok) {
        await recordLlmCall(env.DB, {model,stage:"photo_review_free",ok:false,status:response.status,durationMs:Date.now()-start,chars:0,error:`HTTP_${response.status}`});
        if ([401,402,429].includes(response.status)) return unavailable(`PHOTO_REVIEW_FREE_HTTP_${response.status}`);
        continue;
      }
      const payload = await response.json();
      const verdict = parse(payload);
      await recordLlmCall(env.DB, {model,stage:"photo_review_free",ok:!verdict.unavailable,status:200,durationMs:Date.now()-start,chars:JSON.stringify(payload).length,error:verdict.unavailable ? verdict.reason : null});
      if (!verdict.unavailable) return verdict;
    }
    return unavailable("PHOTO_REVIEW_FREE_UNAVAILABLE");
  } catch { return unavailable("PHOTO_REVIEW_FREE_UNAVAILABLE"); }
}
