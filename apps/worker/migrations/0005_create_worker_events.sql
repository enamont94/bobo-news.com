-- Migration 0005 — table `worker_events`
-- Logs des événements queue/consumer.
-- Idempotente.

CREATE TABLE IF NOT EXISTS worker_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT,
  payload TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_worker_events_type ON worker_events(type);
CREATE INDEX IF NOT EXISTS idx_worker_events_created ON worker_events(created_at);
