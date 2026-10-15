-- Emplacements publicitaires pilotes depuis /admin/ads et index pour la vue trafic en direct.
CREATE TABLE IF NOT EXISTS ad_slots (
  slot TEXT PRIMARY KEY,
  label TEXT,
  partner_name TEXT,
  media_url TEXT,
  media_type TEXT DEFAULT 'image',
  alt_text TEXT,
  target_url TEXT,
  active INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_traffic_events_type_created ON traffic_events(event_type, created_at);
