import { GeminiError, canCall, nextState, parseRetryAfter, withBackoff } from "../../content/ai-providers";
import { TEXT_CALL_USD, imageCost, imageModels, limits, visionModels, type IllustrationEnv } from "./config";
import { adjustSpend, readEngineBreaker, reserveSpend, saveEngineBreaker } from "./store";

/** Moteur indisponible (budget, quota, panne, clé) : ne compte pas comme une tentative de l'article. */
export class EngineUnavailableError extends Error {
  constructor(message: string) { super(message); this.name = "EngineUnavailableError"; }
}

type Part = { text?: string; thought?: boolean; inlineData?: { mimeType: string; data: string } };
type GeminiResponse = { candidates?: Array<{ content?: { parts?: Part[] }; finishReason?: string }>; promptFeedback?: { blockReason?: string } };

export function toBase64(bytes: ArrayBuffer) {
  const data = new Uint8Array(bytes);
  const chunks: string[] = [];
  for (let i = 0; i < data.length; i += 8190) chunks.push(btoa(String.fromCharCode(...data.subarray(i, i + 8190)))); // multiple de 3 : pas de remplissage au milieu
  return chunks.join("");
}
export function fromBase64(text: string) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function post(apiKey: string, model: string, body: unknown, timeoutMs: number): Promise<GeminiResponse> {
  let response: Response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": apiKey }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) { throw new GeminiError(`GEMINI_NETWORK ${String(error).slice(0, 120)}`, null); }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let message = text;
    try { message = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? text; } catch { /* texte brut */ }
    throw new GeminiError(`GEMINI_HTTP_${response.status} ${model} ${message}`.slice(0, 300), response.status, parseRetryAfter(response.headers.get("retry-after")));
  }
  // Réponse 200 coupée ou illisible : générée, donc sans doute facturée.
  try { return await response.json() as GeminiResponse; }
  catch (error) { throw new GeminiError(`GEMINI_BODY ${String(error).slice(0, 120)}`, null); }
}

/** Budget réservé, disjoncteur, retries exponentiels et repli de modèle, communs à tous les appels. */
async function call(env: IllustrationEnv, models: string[], costOf: (model: string) => number, body: unknown, timeoutMs: number, attempts: number, backfill: boolean, sleep?: (ms: number) => Promise<void>) {
  const breaker = await readEngineBreaker(env.DB);
  if (!canCall(breaker)) throw new EngineUnavailableError(`GEMINI_PAUSED ${breaker.lastError ?? ""}`.trim());
  // Les images s'arrêtent à 90 % des plafonds : la vérification des faits, sans laquelle rien ne paraît, garde le reste.
  const caps = limits(env); const text = costOf !== imageCost; const share = text ? 1 : 0.9;
  caps.daily *= share; caps.monthly *= share;
  let lastError: unknown;
  for (const model of models) {
    const cost = costOf(model);
    try {
      const data = await withBackoff(async () => {
        // Chaque envoi est réservé : une relance après un délai dépassé peut être facturée deux fois.
        if (!(await reserveSpend(env.DB, cost, caps, backfill))) throw new EngineUnavailableError("GEMINI_BUDGET_REACHED");
        try { return await post(env.GEMINI_API_KEY!, model, body, timeoutMs); }
        catch (error) {
          // Sans réponse HTTP (délai dépassé), Google a pu facturer : la réservation est gardée.
          if (typeof (error as GeminiError).status === "number") await adjustSpend(env.DB, -cost, backfill, Boolean(env.GEMINI_BATCH_CAP));
          throw error;
        }
      }, { attempts, baseMs: 2000, statusOf: (error) => {
        const status = error instanceof EngineUnavailableError ? 400 : (error as GeminiError).status;
        // Délai dépassé avec un autre modèle disponible : on passe au suivant au lieu d'attendre encore.
        return status === null && text && model !== models[models.length - 1] ? 400 : status;
      }, sleep });
      if (breaker.failures || breaker.state !== "closed") await saveEngineBreaker(env.DB, nextState(breaker, { ok: true }));
      return { data, model, cost };
    } catch (error) {
      if (error instanceof EngineUnavailableError) throw error;
      lastError = error;
      const status = (error as GeminiError).status;
      // Modèle retiré, ou réglage qu'il refuse : suivant. Modèle texte saturé (503) ou muet : suivant aussi, il coûte autant.
      // Pas pour les images : leurs modèles de repli coûtent deux fois plus cher.
      const overloaded = text && (status === null || (typeof status === "number" && status >= 500));
      if ((status === 404 || status === 400 || overloaded) && model !== models[models.length - 1]) continue;
      await saveEngineBreaker(env.DB, nextState(breaker, { ok: false, status, error: String((error as Error).message), retryAfterMs: (error as GeminiError).retryAfterMs }));
      throw new EngineUnavailableError(String((error as Error).message));
    }
  }
  throw new EngineUnavailableError(`GEMINI_NO_MODEL ${String((lastError as Error | undefined)?.message ?? "")}`.slice(0, 300));
}

type CallOptions = { backfill: boolean; sleep?: (ms: number) => Promise<void> };

/** Réponse JSON d'un modèle texte ou vision. `null` : réponse inexploitable. */
export async function geminiJson(env: IllustrationEnv, input: { system: string; text: string; schema: unknown; image?: { mimeType: string; bytes: ArrayBuffer } }, options: CallOptions) {
  const parts: Part[] = [{ text: input.text }];
  if (input.image) parts.push({ inlineData: { mimeType: input.image.mimeType, data: toBase64(input.image.bytes) } });
  const { data, model } = await call(env, visionModels(env), () => TEXT_CALL_USD, {
    systemInstruction: { parts: [{ text: input.system }] },
    contents: [{ role: "user", parts }],
    generationConfig: { temperature: 0, maxOutputTokens: 8192, responseMimeType: "application/json", responseSchema: input.schema },
  }, 45_000, 2, options.backfill, options.sleep);
  const text = (data.candidates?.[0]?.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? "").join("").trim();
  let value: unknown = null;
  try { value = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch { /* inexploitable */ }
  return { value, model };
}

/** Image 16:9 en 2K. `bytes` nul : refus du modèle (filtre de sécurité, réponse sans image). */
export async function geminiImage(env: IllustrationEnv, prompt: string, options: CallOptions) {
  const { data, model, cost } = await call(env, imageModels(env), imageCost, {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9", imageSize: "2K" } },
  }, 120_000, 2, options.backfill, options.sleep);
  // Les modèles à raisonnement renvoient des ébauches (thought) avant l'image finale.
  const image = (data.candidates?.[0]?.content?.parts ?? []).filter((part) => part.inlineData?.data && !part.thought).pop()?.inlineData;
  if (!image) {
    await adjustSpend(env.DB, -cost, options.backfill, Boolean(env.GEMINI_BATCH_CAP)); // aucune image livrée, aucune image facturée
    return { bytes: null, mimeType: "", model, cost: 0, refusal: `NO_IMAGE_${data.promptFeedback?.blockReason ?? data.candidates?.[0]?.finishReason ?? "UNKNOWN"}` };
  }
  return { bytes: fromBase64(image.data), mimeType: image.mimeType, model, cost, refusal: null };
}
