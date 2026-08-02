-- Keep article content fields separate so Markdown/AI output cannot be
-- concatenated into one opaque body. Runtime schema guards also cover older
-- installations that apply migrations outside Wrangler.
ALTER TABLE article_drafts ADD COLUMN introduction TEXT;
ALTER TABLE article_drafts ADD COLUMN sections_json TEXT;
ALTER TABLE article_drafts ADD COLUMN key_takeaways_json TEXT;
ALTER TABLE article_drafts ADD COLUMN conclusion TEXT;
ALTER TABLE article_drafts ADD COLUMN content_schema_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE articles ADD COLUMN introduction TEXT;
ALTER TABLE articles ADD COLUMN key_takeaways_json TEXT;
ALTER TABLE articles ADD COLUMN conclusion TEXT;
ALTER TABLE articles ADD COLUMN content_schema_version INTEGER NOT NULL DEFAULT 1;
