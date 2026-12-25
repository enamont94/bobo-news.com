-- Illustrations éditoriales Gemini : traçabilité, budget, contrôle qualité, audit du catalogue.
-- Référence : le Worker crée ces tables lui-même (src/media/illustration/store.ts).
CREATE TABLE IF NOT EXISTS image_briefs (
  article_key TEXT NOT NULL, input_hash TEXT NOT NULL, brief_json TEXT NOT NULL, fact_status TEXT NOT NULL,
  model TEXT NOT NULL, approved_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (article_key, input_hash)
);
CREATE TABLE IF NOT EXISTS image_generations (
  id TEXT PRIMARY KEY, article_key TEXT NOT NULL, input_hash TEXT NOT NULL, attempt INTEGER NOT NULL, status TEXT NOT NULL,
  model TEXT, prompt TEXT NOT NULL, score INTEGER, qa_json TEXT, reject_reason TEXT, cost_usd REAL NOT NULL DEFAULT 0,
  raw_key TEXT, media_id TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_image_generations_article ON image_generations(article_key, input_hash);
CREATE INDEX IF NOT EXISTS idx_image_generations_created ON image_generations(created_at);
CREATE TABLE IF NOT EXISTS image_generation_budget (
  day TEXT PRIMARY KEY, spent_usd REAL NOT NULL DEFAULT 0, backfill_usd REAL NOT NULL DEFAULT 0, batch_usd REAL NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS image_engine_state (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS image_audits (
  article_id INTEGER PRIMARY KEY, image_url TEXT, verdict TEXT NOT NULL, reasons TEXT NOT NULL, action TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0, previous_json TEXT, checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, repaired_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_image_audits_action ON image_audits(action);
