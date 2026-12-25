import type { D1Database } from "@cloudflare/workers-types";
import { closedState, type BreakerState } from "../../content/ai-providers";

/** Mêmes définitions que migrations/0019_gemini_illustrations.sql. */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS image_briefs (article_key TEXT NOT NULL, input_hash TEXT NOT NULL, brief_json TEXT NOT NULL, fact_status TEXT NOT NULL, model TEXT NOT NULL, approved_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (article_key, input_hash))`,
  `CREATE TABLE IF NOT EXISTS image_generations (id TEXT PRIMARY KEY, article_key TEXT NOT NULL, input_hash TEXT NOT NULL, attempt INTEGER NOT NULL, status TEXT NOT NULL, model TEXT, prompt TEXT NOT NULL, score INTEGER, qa_json TEXT, reject_reason TEXT, cost_usd REAL NOT NULL DEFAULT 0, raw_key TEXT, media_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE INDEX IF NOT EXISTS idx_image_generations_article ON image_generations(article_key, input_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_image_generations_created ON image_generations(created_at)`,
  `CREATE TABLE IF NOT EXISTS image_generation_budget (day TEXT PRIMARY KEY, spent_usd REAL NOT NULL DEFAULT 0, backfill_usd REAL NOT NULL DEFAULT 0, batch_usd REAL NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS image_engine_state (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS image_audits (article_id INTEGER PRIMARY KEY, image_url TEXT, verdict TEXT NOT NULL, reasons TEXT NOT NULL, action TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, previous_json TEXT, checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, repaired_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_image_audits_action ON image_audits(action)`,
];
let ready: Promise<void> | null = null;
export async function ensureIllustrationSchema(db: D1Database) {
  ready ??= (async () => {
    for (const sql of SCHEMA) await db.prepare(sql).run();
    for (const [table, column] of [["image_generation_budget", "batch_usd REAL NOT NULL DEFAULT 0"], ["article_drafts", "publication_batch TEXT"]]) {
      try { await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column}`).run(); }
      catch (error) { if (!/duplicate column|no such table/i.test(String(error))) throw error; }
    }
  })().catch((error) => { ready = null; throw error; });
  await ready;
}
/** Une base neuve par test. */
export function resetIllustrationSchemaForTests() { ready = null; }

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Réserve une dépense AVANT l'appel, en une seule instruction SQL : deux files
 * concurrentes ne peuvent pas dépasser ensemble le plafond.
 */
export async function reserveSpend(db: D1Database, usd: number, caps: { daily: number; monthly: number; backfill: number; batch?: { since: string; total: number } }, backfill: boolean, day = today()): Promise<boolean> {
  await db.prepare("INSERT OR IGNORE INTO image_generation_budget (day) VALUES (?)").bind(day).run();
  const share = backfill ? usd : 0; const batch = caps.batch;
  // Un lot a son propre budget, approuvé à part : il n'entame ni le jour ni le mois des articles courants.
  const lane = batch ? "batch_usd" : "spent_usd - batch_usd";
  const result = await db.prepare(`UPDATE image_generation_budget SET spent_usd = spent_usd + ?, backfill_usd = backfill_usd + ?, batch_usd = batch_usd + ?, calls = calls + 1
    WHERE day = ? AND (? = 1 OR spent_usd - batch_usd + ? <= ?)
      AND (SELECT COALESCE(SUM(batch_usd), 0) FROM image_generation_budget WHERE day >= ?) + ? <= ? AND backfill_usd + ? <= ?
      AND (SELECT COALESCE(SUM(${lane}), 0) FROM image_generation_budget WHERE day >= ?) + ? <= ?`)
    .bind(usd, share, batch ? usd : 0, day, batch ? 1 : 0, usd, caps.daily + 1e-9, batch?.since ?? day, batch ? usd : 0, batch ? batch.total + 1e-9 : Number.MAX_SAFE_INTEGER, share, backfill ? caps.backfill + 1e-9 : Number.MAX_SAFE_INTEGER, `${day.slice(0, 7)}-01`, usd, caps.monthly + 1e-9).run();
  return (result.meta.changes ?? 0) > 0;
}
/** Ajuste une réservation : appel refusé (négatif) ou modèle de repli plus cher (positif). */
export async function adjustSpend(db: D1Database, usd: number, backfill: boolean, batch = false, day = today()) {
  if (Math.abs(usd) < 1e-9) return;
  await db.prepare("UPDATE image_generation_budget SET spent_usd = MAX(0, spent_usd + ?), backfill_usd = MAX(0, backfill_usd + ?), batch_usd = MAX(0, batch_usd + ?) WHERE day = ?").bind(usd, backfill ? usd : 0, batch ? usd : 0, day).run();
}

export async function readEngineBreaker(db: D1Database): Promise<BreakerState> {
  const row = await db.prepare("SELECT value FROM image_engine_state WHERE key = 'breaker'").first<{ value: string }>();
  try { return row ? JSON.parse(row.value) as BreakerState : closedState("gemini"); } catch { return closedState("gemini"); }
}
export async function saveEngineBreaker(db: D1Database, state: BreakerState) {
  await db.prepare("INSERT INTO image_engine_state (key, value) VALUES ('breaker', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP").bind(JSON.stringify(state)).run();
}

/**
 * Article isolé : son fait central n'est pas confirmé par ses sources et
 * personne ne l'a approuvé. Sans table (moteur jamais lancé) : non isolé.
 */
export async function isHeldForFactCheck(db: D1Database, articleKey: string): Promise<boolean> {
  try {
    const row = await db.prepare("SELECT fact_status, approved_at FROM image_briefs WHERE article_key = ? ORDER BY created_at DESC, rowid DESC LIMIT 1").bind(articleKey).first<{ fact_status?: string; approved_at?: string | null }>();
    return row?.fact_status === "unverified" && !row.approved_at;
  } catch (error) {
    if (/no such table/i.test(String(error))) return false;
    throw error;
  }
}
