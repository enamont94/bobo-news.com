ALTER TABLE serper_image_usage ADD COLUMN normalized_query TEXT;
ALTER TABLE serper_image_usage ADD COLUMN status TEXT NOT NULL DEFAULT 'reserved';

UPDATE serper_image_usage
SET normalized_query = lower(trim(search_query)),
    status = CASE WHEN success = 1 THEN 'success' ELSE 'called' END
WHERE normalized_query IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS unique_serper_image_call_per_article
  ON serper_image_usage(article_id);
