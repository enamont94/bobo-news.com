-- Migration 0001: create the "articles" table (manual/editorial articles admin CRUD)
-- Does NOT touch, rename or drop article_drafts (automation/RSS/AI pipeline table).
-- article_drafts remains the automation drafts table.
-- articles becomes the primary table for manually authored editorial articles.

CREATE TABLE IF NOT EXISTS articles (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    excerpt TEXT NOT NULL,
    chapo TEXT,
    content TEXT NOT NULL,
    sections_json TEXT,
    category TEXT NOT NULL,
    image_url TEXT,
    image_alt TEXT,
    image_credit TEXT,
    image_source TEXT,
    image_kind TEXT,
    source_name TEXT,
    source_url TEXT,
    source_display TEXT,
    sources_json TEXT,
    published_at TEXT,
    updated_at TEXT,
    created_at TEXT NOT NULL,
    reading_time INTEGER NOT NULL DEFAULT 1,
    score INTEGER,
    status TEXT NOT NULL DEFAULT 'draft',
    badge TEXT,
    tags_json TEXT,
    seo_title TEXT,
    seo_description TEXT,
    related_articles_json TEXT,
    is_video INTEGER DEFAULT 0
  );

CREATE INDEX IF NOT EXISTS idx_articles_slug ON articles(slug);
CREATE INDEX IF NOT EXISTS idx_articles_status ON articles(status);
CREATE INDEX IF NOT EXISTS idx_articles_category ON articles(category);
CREATE INDEX IF NOT EXISTS idx_articles_published_at ON articles(published_at);
CREATE INDEX IF NOT EXISTS idx_articles_score ON articles(score);
