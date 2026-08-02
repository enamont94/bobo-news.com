-- Mirror the Serper image-search state columns from `articles` onto
-- `article_drafts` so the same atomic pipeline (resolveAndPersistArticleImage)
-- can resolve and persist images for drafts, not only published articles.
ALTER TABLE article_drafts ADD COLUMN featured_image_url TEXT;
ALTER TABLE article_drafts ADD COLUMN image_search_status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE article_drafts ADD COLUMN image_search_provider TEXT;
ALTER TABLE article_drafts ADD COLUMN image_search_started_at TEXT;
ALTER TABLE article_drafts ADD COLUMN image_search_completed_at TEXT;
ALTER TABLE article_drafts ADD COLUMN image_search_locked INTEGER NOT NULL DEFAULT 0;
ALTER TABLE article_drafts ADD COLUMN image_search_completed INTEGER NOT NULL DEFAULT 0;
