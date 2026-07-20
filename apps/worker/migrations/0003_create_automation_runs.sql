-- Migration 0002 — table `automation_runs`
-- Tracking des exécutions cron du pipeline automatique.
-- Idempotente.

CREATE TABLE IF NOT EXISTS automation_runs (
  id TEXT PRIMARY KEY,
  cron TEXT,
  status TEXT DEFAULT 'running',
  started_at TEXT,
  completed_at TEXT,
  articles_discovered INTEGER DEFAULT 0,
  articles_generated INTEGER DEFAULT 0,
  articles_published INTEGER DEFAULT 0,
  articles_failed INTEGER DEFAULT 0,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_automation_runs_started_at ON automation_runs(started_at);
CREATE INDEX IF NOT EXISTS idx_automation_runs_status ON automation_runs(status);
