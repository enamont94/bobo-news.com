-- Google Images is scraped by the authenticated Node runtime and persisted by the Worker.
ALTER TABLE articles ADD COLUMN image_source_url TEXT;
ALTER TABLE articles ADD COLUMN image_source_page TEXT;
ALTER TABLE article_drafts ADD COLUMN image_source_url TEXT;
ALTER TABLE article_drafts ADD COLUMN image_source_page TEXT;
CREATE TABLE IF NOT EXISTS image_search_attempts (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL UNIQUE,
  search_query TEXT NOT NULL,
  normalized_query TEXT,
  status TEXT NOT NULL DEFAULT 'reserved',
  request_status INTEGER,
  success INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
