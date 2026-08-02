-- Durable media library. External image URLs are provenance only; public URLs
-- must point to the configured object storage.
CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'image' CHECK (type = 'image'),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived','blocked','failed')),
  original_source_url TEXT,
  original_source_domain TEXT,
  original_provider TEXT,
  original_result_id TEXT,
  storage_provider TEXT NOT NULL,
  storage_bucket TEXT,
  storage_key_original TEXT,
  storage_key_thumbnail TEXT,
  storage_key_card TEXT,
  storage_key_article TEXT NOT NULL,
  public_url_thumbnail TEXT,
  public_url_card TEXT,
  public_url_article TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  extension TEXT NOT NULL,
  width INTEGER NOT NULL DEFAULT 0,
  height INTEGER NOT NULL DEFAULT 0,
  aspect_ratio REAL NOT NULL DEFAULT 0,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  sha256_hash TEXT NOT NULL UNIQUE,
  perceptual_hash TEXT,
  title TEXT,
  alt_text TEXT NOT NULL,
  caption TEXT,
  credit TEXT,
  copyright_notice TEXT,
  search_query TEXT,
  normalized_search_query TEXT,
  category TEXT,
  keywords_json TEXT,
  entities_json TEXT,
  location TEXT,
  quality_score REAL,
  relevance_score REAL,
  rights_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (rights_status IN ('pending_review','authorized','restricted','rejected')),
  validation_status TEXT NOT NULL DEFAULT 'validated' CHECK (validation_status IN ('pending','validated','failed')),
  usage_count INTEGER NOT NULL DEFAULT 0,
  last_used_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_media_assets_status_category ON media_assets(status, category);
CREATE INDEX IF NOT EXISTS idx_media_assets_source_domain ON media_assets(original_source_domain);
CREATE INDEX IF NOT EXISTS idx_media_assets_perceptual_hash ON media_assets(perceptual_hash);

CREATE TABLE IF NOT EXISTS article_media (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL,
  media_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('featured','inline','thumbnail','social')),
  position INTEGER,
  assigned_by TEXT NOT NULL CHECK (assigned_by IN ('automatic','manual','source')),
  assignment_reason TEXT,
  relevance_score REAL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(article_id, role),
  FOREIGN KEY (media_id) REFERENCES media_assets(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_article_media_article ON article_media(article_id);
CREATE INDEX IF NOT EXISTS idx_article_media_media ON article_media(media_id);

CREATE TABLE IF NOT EXISTS image_search_cache (
  id TEXT PRIMARY KEY,
  query TEXT NOT NULL,
  normalized_query TEXT NOT NULL,
  query_hash TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,
  results_json TEXT NOT NULL,
  selected_media_id TEXT,
  request_count INTEGER NOT NULL DEFAULT 1,
  last_requested_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (selected_media_id) REFERENCES media_assets(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_image_search_cache_expiry ON image_search_cache(expires_at);

CREATE TABLE IF NOT EXISTS image_api_usage (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  usage_date TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  success_count INTEGER NOT NULL DEFAULT 0,
  failure_count INTEGER NOT NULL DEFAULT 0,
  cache_hit_count INTEGER NOT NULL DEFAULT 0,
  media_library_hit_count INTEGER NOT NULL DEFAULT 0,
  daily_limit INTEGER,
  estimated_cost REAL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(provider, usage_date)
);

CREATE TABLE IF NOT EXISTS image_processing_locks (
  article_id TEXT PRIMARY KEY,
  locked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL
);

ALTER TABLE articles ADD COLUMN featured_image_media_id TEXT;
ALTER TABLE articles ADD COLUMN featured_image_locked INTEGER NOT NULL DEFAULT 0;
ALTER TABLE articles ADD COLUMN image_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE articles ADD COLUMN image_query TEXT;

ALTER TABLE article_drafts ADD COLUMN featured_image_media_id TEXT;
ALTER TABLE article_drafts ADD COLUMN featured_image_locked INTEGER NOT NULL DEFAULT 0;
ALTER TABLE article_drafts ADD COLUMN image_status TEXT NOT NULL DEFAULT 'pending';
