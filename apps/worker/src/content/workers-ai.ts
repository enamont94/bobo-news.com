import type { D1Database } from "@cloudflare/workers-types";

/**
 * Moteur de redaction gratuit : Cloudflare Workers AI, inclus dans le compte
 * Cloudflare du site (allocation gratuite de 10 000 « neurones » par jour,
 * remise a zero a 00:00 UTC, sans carte bancaire ni credit a acheter).
 *
 * Chaque appel est decompte dans D1 (table workers_ai_usage) pour ne jamais
 * depasser l'allocation : la redaction des articles passe avant l'assistant
 * de lecture, qui laisse toujours de quoi publier jusqu'a minuit.
 */

export type AiBinding = {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
};

/** `image` : recherche, contrôle et création d'images ; ne touche jamais à la part de la rédaction. */
export type AiTier = "write" | "review" | "assist" | "image";

/** Allocation gratuite quotidienne de Workers AI (plan Free comme Paid). */
export const FREE_DAILY_NEURONS = 10_000;
/** Marge de securite : on s'arrete avant la limite reelle. */
export const SAFETY_MARGIN = 300;
/** Cout moyen observe d'un article complet (redaction + relecture), en neurones. */
export const NEURONS_PER_ARTICLE = 300;

export const DEFAULT_WRITE_MODELS = ["@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"];
// Relecteur : un autre modele que le redacteur, pour un regard independant.
export const DEFAULT_REVIEW_MODELS = ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"];
/**
 * Durée pendant laquelle un refus « allocation épuisée » de Cloudflare suspend Workers AI.
 * Avant, ce refus bloquait toute la rédaction jusqu'à minuit UTC ; avec l'offre payante,
 * l'allocation gratuite dépassée est facturée au lieu d'être refusée : un refus isolé
 * (ou une erreur mal classée) ne doit plus arrêter le journal pour la journée.
 */
export const EXHAUSTED_COOLDOWN_MINUTES = 30;
export const DEFAULT_ASSIST_MODELS = ["@cf/mistralai/mistral-small-3.1-24b-instruct"];

// Tarifs publies par Cloudflare, en neurones par token (entree, sortie).
const RATES: Record<string, [number, number]> = {
  "@cf/mistralai/mistral-small-3.1-24b-instruct": [0.031876, 0.050488],
  "@cf/meta/llama-4-scout-17b-16e-instruct": [0.024545, 0.077273],
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast": [0.026668, 0.204805],
  "@cf/meta/llama-3.1-8b-instruct-fp8": [0.013636, 0.027273],
};
const DEFAULT_RATE: [number, number] = [0.05, 0.2];

export function estimateTokens(text: string) {
  // Francais : environ 3,5 caracteres par token.
  return Math.ceil(text.length / 3.5);
}

export function neuronCost(model: string, inputTokens: number, outputTokens: number) {
  const [input, output] = RATES[model] ?? DEFAULT_RATE;
  return inputTokens * input + outputTokens * output;
}

export function tierForStage(stage: string): AiTier {
  if (stage === "editorial_review") return "review";
  if (stage === "article_question") return "assist";
  return "write";
}

export function aiDay(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/**
 * Reserve a garder pour les articles encore a publier aujourd'hui (UTC) :
 * l'assistant de lecture ne doit pas empecher la publication de 23 h.
 */
export function editorialReserve(now = new Date()) {
  const hoursLeft = 24 - now.getUTCHours();
  return hoursLeft * NEURONS_PER_ARTICLE;
}

/** Coût réel d'un article sorti, brouillons refusés, corrections et relectures compris (12 400 neurones pour 18 articles le 28/12/2026), avec marge. */
export const NEURONS_PER_PUBLISHED_ARTICLE = 1_000;
/**
 * Part gardée pour la rédaction jusqu'à la fin du jour UTC : 18 articles par jour, au plus 30 % du plafond.
 * Le 28/12/2026, les images avaient pris 87 % du budget et plus aucun article ne pouvait être rédigé.
 */
export function writingReserve(limit: number, now = new Date()) {
  return Math.round(Math.min(18 * NEURONS_PER_PUBLISHED_ARTICLE, limit * 0.3) * (24 - now.getUTCHours()) / 24);
}

/**
 * Entretien des anciennes images : autorisé seulement si les images sont en dessous de leur rythme du jour,
 * pour laisser de quoi contrôler les photos des articles du soir.
 */
export function maintenanceAllowed(used: number, limit: number, now = new Date()) {
  return used <= (limit - SAFETY_MARGIN) * 0.7 * (now.getUTCHours() + 1) / 24;
}

/** Un appel estime a `estimate` neurones est-il permis, compte tenu de l'usage du jour ? */
export function canSpendNeurons(used: number, estimate: number, tier: AiTier, limit = FREE_DAILY_NEURONS, now = new Date()) {
  const ceiling = limit - SAFETY_MARGIN;
  if (tier === "assist") return used + estimate + editorialReserve(now) <= ceiling;
  if (tier === "image") return used + estimate + writingReserve(limit, now) <= ceiling;
  return used + estimate <= ceiling;
}

let schemaReady: Promise<void> | null = null;
async function ensureSchema(db: D1Database) {
  if (!schemaReady) {
    schemaReady = db.prepare(`CREATE TABLE IF NOT EXISTS workers_ai_usage (
      day TEXT NOT NULL,
      stage TEXT NOT NULL,
      neurons REAL NOT NULL DEFAULT 0,
      calls INTEGER NOT NULL DEFAULT 0,
      failures INTEGER NOT NULL DEFAULT 0,
      exhausted INTEGER NOT NULL DEFAULT 0,
      exhausted_at TEXT,
      PRIMARY KEY (day, stage)
    )`).run()
      // Bases créées avant l'horodatage du refus : colonne ajoutée une fois (erreur « duplicate column » ignorée).
      .then(() => db.prepare("ALTER TABLE workers_ai_usage ADD COLUMN exhausted_at TEXT").run().catch(() => undefined))
      .then(() => undefined).catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
}

export async function neuronsUsedToday(db: D1Database): Promise<{ used: number; exhausted: boolean }> {
  await ensureSchema(db);
  // Seul un refus récent (horodaté) suspend Workers AI ; l'ancien drapeau sans heure est ignoré.
  const row = await db.prepare(`SELECT COALESCE(SUM(neurons), 0) AS used,
      COALESCE(MAX(CASE WHEN exhausted = 1 AND exhausted_at >= datetime('now', ?) THEN 1 ELSE 0 END), 0) AS exhausted
    FROM workers_ai_usage WHERE day = ?`)
    .bind(`-${EXHAUSTED_COOLDOWN_MINUTES} minutes`, aiDay()).first<{ used: number; exhausted: number }>();
  return { used: Number(row?.used ?? 0), exhausted: Boolean(row?.exhausted) };
}

export async function recordNeurons(db: D1Database, stage: string, neurons: number, ok: boolean, exhausted = false) {
  try {
    await ensureSchema(db);
    await db.prepare(`INSERT INTO workers_ai_usage (day, stage, neurons, calls, failures, exhausted, exhausted_at) VALUES (?, ?, ?, 1, ?, ?, CASE WHEN ? = 1 THEN datetime('now') END)
      ON CONFLICT(day, stage) DO UPDATE SET neurons = neurons + excluded.neurons, calls = calls + 1,
        failures = failures + excluded.failures, exhausted = MAX(exhausted, excluded.exhausted),
        exhausted_at = COALESCE(excluded.exhausted_at, exhausted_at)`)
      .bind(aiDay(), stage, Math.max(0, neurons), ok ? 0 : 1, exhausted ? 1 : 0, exhausted ? 1 : 0).run();
  } catch {
    /* compteur facultatif */
  }
}

/** Neurones réels de Mistral Small 3.1 d'après les jetons renvoyés (31 876 par million en entrée, 50 488 en sortie ; vérifié sur la mesure Cloudflare du 29/12/2026). */
export function mistralNeurons(output: unknown): number | null {
  const usage = (output as { usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } } | null)?.usage;
  const input = Number(usage?.prompt_tokens); const produced = Number(usage?.completion_tokens);
  return Number.isFinite(input) && input > 0 && Number.isFinite(produced) && produced >= 0 ? input * 0.031876 + produced * 0.050488 : null;
}

/** Remplace l'estimation réservée avant l'appel par la consommation réelle. Sans mesure, l'estimation reste. */
export async function settleNeurons(db: D1Database, stage: string, estimate: number, output: unknown) {
  const real = mistralNeurons(output);
  if (real === null) return;
  try {
    await db.prepare("UPDATE workers_ai_usage SET neurons = MAX(0, neurons + ?) WHERE day = ? AND stage = ?").bind(real - estimate, aiDay(), stage).run();
  } catch { /* compteur facultatif */ }
}

export async function usageSummary(db: D1Database, days = 7) {
  await ensureSchema(db);
  const rows = await db.prepare("SELECT day, stage, ROUND(neurons) AS neurons, calls, failures, exhausted FROM workers_ai_usage WHERE day >= date('now', ?) ORDER BY day DESC, neurons DESC")
    .bind(`-${days} days`).all();
  return rows.results ?? [];
}

export class WorkersAiError extends Error {
  model: string;
  /** Allocation gratuite du jour epuisee : inutile de reessayer avant minuit UTC. */
  exhausted: boolean;
  constructor(message: string, model: string, exhausted = false) {
    super(message);
    this.name = "WorkersAiError";
    this.model = model;
    this.exhausted = exhausted;
  }
}

/**
 * Refus explicite « allocation de neurones épuisée » (code 4006). Les erreurs de capacité
 * temporaire (3040), de contexte trop long ou de délai ne sont PAS des quotas : on passe
 * au modèle suivant au lieu de suspendre la rédaction.
 */
export function isQuotaError(message: string) {
  return /\b4006\b|daily free allocation|used up your daily|neurons? (allocation|limit)|account.*(limit|quota).*(reached|exceeded)/i.test(message)
    && !/capacity temporarily|\b3040\b|context (window|length)|max(imum)? tokens|timeout|timed out/i.test(message);
}

/** Texte de la reponse, quel que soit le format renvoye par le modele. */
export function responseText(output: unknown): string {
  if (typeof output === "string") return output;
  const value = output as { response?: unknown; choices?: Array<{ message?: { content?: unknown } }> } | null;
  const response = value?.response ?? value?.choices?.[0]?.message?.content;
  if (typeof response === "string") return response;
  // Certains modeles renvoient directement l'objet JSON demande.
  if (response && typeof response === "object") return JSON.stringify(response);
  return "";
}

export type WorkersAiCall = {
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  temperature: number;
  timeoutMs: number;
};

export async function runWorkersAi(ai: AiBinding, model: string, call: WorkersAiCall) {
  const startedAt = Date.now();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new WorkersAiError(`Workers AI : delai depasse (${model})`, model)), call.timeoutMs);
  });
  let output: unknown;
  try {
    output = await Promise.race([
      ai.run(model, {
        messages: [
          { role: "system", content: call.systemPrompt },
          { role: "user", content: call.userPrompt },
        ],
        max_tokens: call.maxTokens,
        temperature: call.temperature,
      }),
      timeout,
    ]);
  } catch (error) {
    if (error instanceof WorkersAiError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    throw new WorkersAiError(`Workers AI (${model}) : ${message.slice(0, 300)}`, model, isQuotaError(message));
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
  const text = responseText(output).trim();
  const usage = (output as { usage?: { prompt_tokens?: number; completion_tokens?: number; neurons?: number } } | null)?.usage;
  const inputTokens = usage?.prompt_tokens ?? estimateTokens(call.systemPrompt + call.userPrompt);
  const outputTokens = usage?.completion_tokens ?? estimateTokens(text);
  const neurons = typeof usage?.neurons === "number" ? usage.neurons : neuronCost(model, inputTokens, outputTokens);
  return { text, neurons, durationMs: Date.now() - startedAt, inputTokens, outputTokens };
}

/**
 * Coût Workers AI du mois civil (UTC) : par jour, neurones au-delà des 10 000 inclus × tarif.
 * Lit au plus ~31 × étapes lignes (table agrégée par jour et étape).
 */
export async function workersAiMonthCostUsd(db: D1Database, usdPer1000: number, now = new Date()) {
  if (!(usdPer1000 > 0)) return 0;
  await ensureSchema(db);
  const month = now.toISOString().slice(0, 7);
  const rows = (await db.prepare("SELECT day, SUM(neurons) AS n FROM workers_ai_usage WHERE day >= ? GROUP BY day").bind(`${month}-01`).all<{ day: string; n: number }>()).results ?? [];
  return rows.reduce((sum, row) => sum + Math.max(0, Number(row.n) - FREE_DAILY_NEURONS) * usdPer1000 / 1000, 0);
}
