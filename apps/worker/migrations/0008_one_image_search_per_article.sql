-- A completed search is terminal for automatic processing. Manual tooling may
-- explicitly reset this flag when an editor requests a new attempt.
ALTER TABLE articles ADD COLUMN image_search_completed INTEGER NOT NULL DEFAULT 0;
