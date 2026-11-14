-- Tables et colonnes jusqu'ici créées à la main ou à l'exécution :
-- les déclarer rend une base neuve conforme à la production.
CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  url TEXT NOT NULL,
  category TEXT,
  active INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS supervisor_incidents (
  key TEXT PRIMARY KEY, severity TEXT NOT NULL, title TEXT NOT NULL, detail TEXT,
  status TEXT NOT NULL DEFAULT 'open', first_seen TEXT NOT NULL, last_seen TEXT NOT NULL,
  occurrences INTEGER NOT NULL DEFAULT 1, notified_at TEXT, notify_attempts INTEGER NOT NULL DEFAULT 0,
  last_notify_error TEXT, escalated_at TEXT, resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS supervisor_incident_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL, event TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS supervisor_heartbeat (
  id INTEGER PRIMARY KEY CHECK (id = 1), at TEXT NOT NULL, ok INTEGER NOT NULL, detail TEXT
);
