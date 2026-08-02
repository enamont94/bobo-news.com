ALTER TABLE articles ADD COLUMN featured_image_url TEXT;
ALTER TABLE articles ADD COLUMN image_search_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE articles ADD COLUMN image_search_provider TEXT;
ALTER TABLE articles ADD COLUMN image_search_started_at TEXT;
ALTER TABLE articles ADD COLUMN image_search_completed_at TEXT;
ALTER TABLE articles ADD COLUMN image_search_locked INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS serper_image_usage (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL UNIQUE,
  search_query TEXT NOT NULL,
  credits_used INTEGER NOT NULL DEFAULT 1 CHECK (credits_used = 1),
  request_status INTEGER,
  success INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS unique_serper_request_per_article
  ON serper_image_usage(article_id);
