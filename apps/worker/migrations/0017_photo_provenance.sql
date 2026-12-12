-- Traçabilité de chaque photographie retenue par le moteur photo v5.
-- Une ligne par (média, article). Aucune donnée existante n'est modifiée.
CREATE TABLE IF NOT EXISTS photo_provenance (
  media_id TEXT NOT NULL,
  article_key TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  original_url TEXT NOT NULL,
  source_page_url TEXT NOT NULL,
  author TEXT,
  license TEXT NOT NULL,
  license_url TEXT,
  rights_status TEXT NOT NULL,
  taken_at TEXT,
  retrieved_at TEXT NOT NULL,
  entities_json TEXT,
  score INTEGER NOT NULL,
  score_json TEXT NOT NULL,
  selection_reason TEXT,
  archive_label TEXT,
  query TEXT,
  transformations TEXT NOT NULL,
  PRIMARY KEY (media_id, article_key)
);
CREATE INDEX IF NOT EXISTS idx_photo_provenance_article ON photo_provenance(article_key);
