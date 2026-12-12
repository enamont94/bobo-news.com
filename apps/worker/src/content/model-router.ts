import type { D1Database } from "@cloudflare/workers-types";

/**
 * Choix automatique des modeles OpenRouter gratuits.
 *
 * Chaque appel reel est journalise (modele, succes, duree, longueur, erreur).
 * Les modeles sont ensuite classes par taux de reussite recent : un modele qui
 * echoue (timeout, contenu vide, quota) passe derriere, et des modeles gratuits
 * decouverts dans le catalogue OpenRouter sont essayes a sa place.
 */

export type LlmCallRecord = {
  model: string;
  stage: string;
  ok: boolean;
  status?: number | null;
  durationMs: number;
  chars: number;
  error?: string | null;
};

export type ModelStats = { model: string; success: number; failure: number; lastFailures: number; avgSuccessMs: number | null };

const CATALOG_TTL_HOURS = 12;
const MIN_CONTEXT = 32_000;
// Modeles trop petits ou specialises (code, vision, moderation) : ecartes de la redaction.
const EXCLUDED_MODEL_PATTERN = /coder|code|vision|-vl\b|-vl:|omni|guard|safety|embed|tts|whisper|ocr|math|laguna|poolside|lfm|(\b|-)(1|1\.5|2|3|4|7|8|9)b\b|tiny|mini-?\d*b|nano/i;

let schemaReady: Promise<void> | null = null;

async function ensureSchema(db: D1Database) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db.prepare(`CREATE TABLE IF NOT EXISTS llm_calls (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        model TEXT NOT NULL,
        stage TEXT,
        ok INTEGER NOT NULL,
        status INTEGER,
        duration_ms INTEGER,
        chars INTEGER,
        error TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`).run();
      await db.prepare("CREATE INDEX IF NOT EXISTS idx_llm_calls_model_date ON llm_calls (model, created_at)").run();
      await db.prepare(`CREATE TABLE IF NOT EXISTS llm_free_models (
        id TEXT PRIMARY KEY,
        context_length INTEGER,
        created INTEGER,
        fetched_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`).run();
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
}

export async function recordLlmCall(db: D1Database, record: LlmCallRecord) {
  try {
    await ensureSchema(db);
    await db.prepare("INSERT INTO llm_calls (model, stage, ok, status, duration_ms, chars, error) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(record.model, record.stage, record.ok ? 1 : 0, record.status ?? null, Math.round(record.durationMs), record.chars, record.error ? record.error.slice(0, 300) : null)
      .run();
  } catch {
    /* journal facultatif */
  }
}

/** Catalogue des modeles gratuits OpenRouter (rafraichi toutes les 12 h, sans cle). */
export async function getFreeModelCatalog(db: D1Database): Promise<string[]> {
  await ensureSchema(db);
  const fresh = await db.prepare(`SELECT COUNT(*) AS n FROM llm_free_models WHERE fetched_at >= datetime('now', '-${CATALOG_TTL_HOURS} hours')`).first<{ n: number }>();
  if (!fresh?.n) {
    try {
      const response = await fetch("https://openrouter.ai/api/v1/models", { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
      if (response.ok) {
        const payload = (await response.json()) as { data?: Array<{ id: string; context_length?: number; created?: number; architecture?: { output_modalities?: string[] } }> };
        const models = (payload.data ?? []).filter((model) => model.id.endsWith(":free") && (model.context_length ?? 0) >= MIN_CONTEXT && !EXCLUDED_MODEL_PATTERN.test(model.id) && (!model.architecture?.output_modalities || model.architecture.output_modalities.includes("text")));
        if (models.length) {
          await db.prepare("DELETE FROM llm_free_models").run();
          for (const model of models) {
            await db.prepare("INSERT OR REPLACE INTO llm_free_models (id, context_length, created) VALUES (?, ?, ?)").bind(model.id, model.context_length ?? 0, model.created ?? 0).run();
          }
        }
      }
    } catch {
      /* catalogue indisponible : on garde l'ancien */
    }
  }
  const rows = await db.prepare("SELECT id FROM llm_free_models ORDER BY created DESC, context_length DESC").all<{ id: string }>();
  return (rows.results ?? []).map((row) => row.id);
}

/** Statistiques gardées 5 min par instance : elles relisaient des milliers d'appels LLM à chaque rédaction. */
const modelStatsCache = new Map<number, { at: number; stats: Map<string, ModelStats> }>();

export async function getModelStats(db: D1Database, hours = 48): Promise<Map<string, ModelStats>> {
  const cached = modelStatsCache.get(hours);
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.stats;
  const stats = await loadModelStats(db, hours);
  modelStatsCache.set(hours, { at: Date.now(), stats });
  return stats;
}

/** Pour les tests. */
export function resetModelStatsCache() {
  modelStatsCache.clear();
}

async function loadModelStats(db: D1Database, hours: number): Promise<Map<string, ModelStats>> {
  await ensureSchema(db);
  const rows = await db.prepare(`
    SELECT +model AS model,
      SUM(ok) AS success,
      SUM(1 - ok) AS failure,
      AVG(CASE WHEN ok = 1 THEN duration_ms END) AS avg_success_ms
    FROM llm_calls WHERE created_at >= datetime('now', ?) GROUP BY +model
  `).bind(`-${hours} hours`).all<{ model: string; success: number; failure: number; avg_success_ms: number | null }>();
  const recent = await db.prepare(`
    SELECT model, ok FROM llm_calls WHERE created_at >= datetime('now', '-12 hours') ORDER BY created_at DESC LIMIT 200
  `).all<{ model: string; ok: number }>();
  const lastFailures = new Map<string, number>();
  const closed = new Set<string>();
  for (const row of recent.results ?? []) {
    if (closed.has(row.model)) continue;
    if (row.ok) closed.add(row.model);
    else lastFailures.set(row.model, (lastFailures.get(row.model) ?? 0) + 1);
  }
  const stats = new Map<string, ModelStats>();
  for (const row of rows.results ?? []) {
    stats.set(row.model, { model: row.model, success: row.success ?? 0, failure: row.failure ?? 0, lastFailures: lastFailures.get(row.model) ?? 0, avgSuccessMs: row.avg_success_ms });
  }
  return stats;
}

/** Score : taux de reussite lisse, penalise par les echecs consecutifs recents et la lenteur. */
export function scoreModel(stats: ModelStats | undefined, preferred: boolean): number {
  const success = stats?.success ?? 0;
  const failure = stats?.failure ?? 0;
  let score = (success + 1) / (success + failure + 2);
  const streak = stats?.lastFailures ?? 0;
  if (streak >= 2) score *= Math.pow(0.6, streak - 1);
  if (stats?.avgSuccessMs && stats.avgSuccessMs > 120_000) score *= 0.85;
  if (preferred) score += 0.05;
  return score;
}

/**
 * Modeles a essayer, du plus fiable au moins fiable : les modeles configures
 * et ceux du catalogue gratuit, classes par leur historique recent. Un modele
 * jamais essaye a un score neutre (0,5) : il passe devant un modele qui echoue.
 */
export function rankModels(configured: string[], catalog: string[], stats: Map<string, ModelStats>, limit = 3): string[] {
  const candidates = [...new Set([...configured, ...catalog])].filter(Boolean);
  const preferred = new Set(configured);
  return candidates
    .map((model, index) => ({ model, score: scoreModel(stats.get(model), preferred.has(model)), index }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.model);
}
