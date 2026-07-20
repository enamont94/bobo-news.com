-- Migration 0004 — tables analytics (trafic + publicités)
-- traffic_events, ad_events
-- Idempotentes (IF NOT EXISTS).

-- ============================================
-- 1. traffic_events — événements de trafic
-- ============================================
CREATE TABLE IF NOT EXISTS traffic_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  page_path TEXT NOT NULL,
  article_slug TEXT,
  category TEXT,
  referrer_domain TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  country TEXT,
  region TEXT,
  city TEXT,
  device_type TEXT,
  browser TEXT,
  session_id TEXT,
  visitor_id TEXT,
  consent_analytics INTEGER DEFAULT 0,
  consent_ads INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_traffic_events_created ON traffic_events(created_at);
CREATE INDEX IF NOT EXISTS idx_traffic_events_page ON traffic_events(page_path);
CREATE INDEX IF NOT EXISTS idx_traffic_events_event_type ON traffic_events(event_type);

-- ============================================
-- 2. ad_events — événements publicitaires
-- ============================================
CREATE TABLE IF NOT EXISTS ad_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  slot_id TEXT NOT NULL,
  page_path TEXT,
  article_slug TEXT,
  referrer_domain TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  country TEXT,
  region TEXT,
  city TEXT,
  device_type TEXT,
  browser TEXT,
  session_id TEXT,
  visitor_id TEXT,
  target_url TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ad_events_slot_created ON ad_events(slot_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ad_events_event_type ON ad_events(event_type);
