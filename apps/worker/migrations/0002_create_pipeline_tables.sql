-- Migration 0002 — tables du pipeline automatique
-- raw_items, article_drafts, clusters, cluster_items
-- Idempotentes (IF NOT EXISTS).

-- ============================================
-- 1. raw_items — articles bruts ingérés (RSS, Google News, etc.)
-- ============================================
CREATE TABLE IF NOT EXISTS raw_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER,
  title TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  description TEXT,
  category TEXT,
  language TEXT DEFAULT 'fr',
  status TEXT DEFAULT 'raw',
  published_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  image_url TEXT,
  image_alt TEXT,
  image_source TEXT,
  image_query TEXT,
  image_kind TEXT DEFAULT 'fallback'
);

CREATE INDEX IF NOT EXISTS idx_raw_items_url ON raw_items(url);
CREATE INDEX IF NOT EXISTS idx_raw_items_status ON raw_items(status);
CREATE INDEX IF NOT EXISTS idx_raw_items_category ON raw_items(category);
CREATE INDEX IF NOT EXISTS idx_raw_items_created_at ON raw_items(created_at);

-- ============================================
-- 2. article_drafts — brouillons générés par IA
-- ============================================
CREATE TABLE IF NOT EXISTS article_drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cluster_id INTEGER,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  excerpt TEXT,
  content TEXT,
  tags TEXT,
  category TEXT,
  quality_score INTEGER,
  status TEXT DEFAULT 'draft',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  published_at TEXT,
  image_url TEXT,
  image_alt TEXT,
  image_credit TEXT,
  image_source TEXT,
  image_query TEXT,
  image_prompt TEXT,
  image_kind TEXT DEFAULT 'fallback',
  content_length INTEGER DEFAULT 0,
  publication_blocked_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_article_drafts_slug ON article_drafts(slug);
CREATE INDEX IF NOT EXISTS idx_article_drafts_status ON article_drafts(status);
CREATE INDEX IF NOT EXISTS idx_article_drafts_category ON article_drafts(category);
CREATE INDEX IF NOT EXISTS idx_article_drafts_cluster_id ON article_drafts(cluster_id);

-- ============================================
-- 3. clusters — regroupement thématique
-- ============================================
CREATE TABLE IF NOT EXISTS clusters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  main_title TEXT NOT NULL,
  category TEXT,
  score INTEGER DEFAULT 0,
  item_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'clustered',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_clusters_status ON clusters(status);
CREATE INDEX IF NOT EXISTS idx_clusters_category ON clusters(category);

-- ============================================
-- 4. cluster_items — liaison cluster ↔ raw_items
-- ============================================
CREATE TABLE IF NOT EXISTS cluster_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cluster_id INTEGER NOT NULL,
  raw_item_id INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cluster_items_cluster ON cluster_items(cluster_id);
CREATE INDEX IF NOT EXISTS idx_cluster_items_raw_item ON cluster_items(raw_item_id);
