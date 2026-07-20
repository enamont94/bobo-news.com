-- Migration 0006 — Ajout categories, article_sources, article_images,
-- article_validation_results, article_pipeline_events, publishing_slots,
-- queue_failures, search_logs, admin_users.
-- Mise à jour de automation_runs et articles.
-- Recherche FTS5.
-- Toutes les opérations sont idempotentes (IF NOT EXISTS).

-- ============================================
-- 1. categories — source unique des catégories
-- ============================================
CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL,
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT
);

-- Données initiales (7 catégories officielles)
INSERT OR IGNORE INTO categories (id, slug, label, display_order) VALUES
    ('france', 'france', 'France', 1),
    ('international', 'international', 'International', 2),
    ('tech', 'tech', 'Tech', 3),
    ('sport', 'sport', 'Sport', 4),
    ('politique', 'politique', 'Politique', 5),
    ('science', 'science', 'Science', 6),
    ('culture', 'culture', 'Culture', 7);

-- ============================================
-- 2. articles — colonnes supplémentaires
-- ============================================
-- category_id (FK vers categories) en plus du category TEXT existant
ALTER TABLE articles ADD COLUMN category_id TEXT REFERENCES categories(id);

-- Métadonnées de contenu
ALTER TABLE articles ADD COLUMN character_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE articles ADD COLUMN word_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE articles ADD COLUMN reading_time_minutes INTEGER;

-- Scores de qualité
ALTER TABLE articles ADD COLUMN quality_score REAL;
ALTER TABLE articles ADD COLUMN factual_score REAL;
ALTER TABLE articles ADD COLUMN relevance_score REAL;

-- Mise en avant
ALTER TABLE articles ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0;
ALTER TABLE articles ADD COLUMN is_breaking INTEGER NOT NULL DEFAULT 0;

-- Planification
ALTER TABLE articles ADD COLUMN event_date TEXT;
ALTER TABLE articles ADD COLUMN scheduled_at TEXT;

-- Statuts étendus (rejet, échec)
ALTER TABLE articles ADD COLUMN rejection_code TEXT;
ALTER TABLE articles ADD COLUMN rejection_reason TEXT;
ALTER TABLE articles ADD COLUMN failure_code TEXT;
ALTER TABLE articles ADD COLUMN failure_message TEXT;

-- Déduplication et regroupement sémantique
ALTER TABLE articles ADD COLUMN content_hash TEXT;
ALTER TABLE articles ADD COLUMN semantic_group_id TEXT;

-- SEO étendu
ALTER TABLE articles ADD COLUMN canonical_url TEXT;

-- Index supplémentaires
CREATE INDEX IF NOT EXISTS idx_articles_category_id ON articles(category_id);
CREATE INDEX IF NOT EXISTS idx_articles_scheduled_at ON articles(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_articles_category_status ON articles(category_id, status);
CREATE INDEX IF NOT EXISTS idx_articles_content_hash ON articles(content_hash);

-- ============================================
-- 3. article_sources — sources de chaque article
-- ============================================
CREATE TABLE IF NOT EXISTS article_sources (
    id TEXT PRIMARY KEY,
    article_id TEXT NOT NULL,
    source_url TEXT NOT NULL,
    normalized_url TEXT NOT NULL,
    publisher TEXT,
    source_title TEXT,
    source_excerpt TEXT,
    source_published_at TEXT,
    retrieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reliability_score REAL,
    is_primary INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE,
    UNIQUE(article_id, normalized_url)
);

CREATE INDEX IF NOT EXISTS idx_sources_article ON article_sources(article_id);
CREATE INDEX IF NOT EXISTS idx_sources_normalized_url ON article_sources(normalized_url);

-- ============================================
-- 4. article_images — métadonnées des images
-- ============================================
CREATE TABLE IF NOT EXISTS article_images (
    id TEXT PRIMARY KEY,
    article_id TEXT NOT NULL,
    original_url TEXT,
    hosted_url TEXT NOT NULL,
    provider TEXT,
    license TEXT,
    attribution TEXT,
    alt_text TEXT,
    width INTEGER,
    height INTEGER,
    mime_type TEXT,
    perceptual_hash TEXT,
    relevance_score REAL,
    validation_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (validation_status IN ('pending', 'approved', 'rejected')),
    rejection_reason TEXT,
    is_primary INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    validated_at TEXT,
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_images_article ON article_images(article_id);
CREATE INDEX IF NOT EXISTS idx_images_validation ON article_images(validation_status);

-- ============================================
-- 5. article_validation_results — résultats du contrôle qualité
-- ============================================
CREATE TABLE IF NOT EXISTS article_validation_results (
    id TEXT PRIMARY KEY,
    article_id TEXT NOT NULL,
    validation_type TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('warning', 'error')),
    code TEXT NOT NULL,
    message TEXT NOT NULL,
    field TEXT,
    passed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_validation_article ON article_validation_results(article_id);
CREATE INDEX IF NOT EXISTS idx_validation_code ON article_validation_results(code);

-- ============================================
-- 6. article_pipeline_events — historique détaillé
-- ============================================
CREATE TABLE IF NOT EXISTS article_pipeline_events (
    id TEXT PRIMARY KEY,
    article_id TEXT,
    automation_run_id TEXT,
    event_type TEXT NOT NULL,
    previous_status TEXT,
    new_status TEXT,
    success INTEGER NOT NULL DEFAULT 1,
    error_code TEXT,
    error_message TEXT,
    duration_ms INTEGER,
    metadata_json TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE SET NULL,
    FOREIGN KEY (automation_run_id) REFERENCES automation_runs(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_pipeline_article ON article_pipeline_events(article_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pipeline_run ON article_pipeline_events(automation_run_id);
CREATE INDEX IF NOT EXISTS idx_pipeline_event_type ON article_pipeline_events(event_type);

-- ============================================
-- 7. automation_runs — colonnes supplémentaires
-- ============================================
ALTER TABLE automation_runs ADD COLUMN trigger_type TEXT
    CHECK (trigger_type IN ('cron', 'manual', 'retry', 'webhook'));
ALTER TABLE automation_runs ADD COLUMN articles_validated INTEGER NOT NULL DEFAULT 0;
ALTER TABLE automation_runs ADD COLUMN articles_scheduled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE automation_runs ADD COLUMN articles_rejected INTEGER NOT NULL DEFAULT 0;
ALTER TABLE automation_runs ADD COLUMN metadata_json TEXT;

CREATE INDEX IF NOT EXISTS idx_runs_status_started ON automation_runs(status, started_at DESC);

-- ============================================
-- 8. publishing_slots — planification des publications
-- ============================================
CREATE TABLE IF NOT EXISTS publishing_slots (
    id TEXT PRIMARY KEY,
    article_id TEXT NOT NULL UNIQUE,
    scheduled_at TEXT NOT NULL,
    priority INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'published', 'cancelled', 'failed')),
    attempt_count INTEGER NOT NULL DEFAULT 0,
    last_attempt_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_publishing_status_date ON publishing_slots(status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_publishing_article ON publishing_slots(article_id);

-- ============================================
-- 9. queue_failures — échecs de queue
-- ============================================
CREATE TABLE IF NOT EXISTS queue_failures (
    id TEXT PRIMARY KEY,
    message_id TEXT,
    article_id TEXT,
    automation_run_id TEXT,
    queue_name TEXT NOT NULL,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    payload_json TEXT,
    error_code TEXT,
    error_message TEXT,
    stack_trace TEXT,
    first_failed_at TEXT NOT NULL,
    last_failed_at TEXT NOT NULL,
    resolved_at TEXT,
    FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_queue_failures_unresolved ON queue_failures(resolved_at, last_failed_at DESC);

-- ============================================
-- 10. search_logs — journal de recherche
-- ============================================
CREATE TABLE IF NOT EXISTS search_logs (
    id TEXT PRIMARY KEY,
    query TEXT NOT NULL,
    normalized_query TEXT NOT NULL,
    result_count INTEGER NOT NULL DEFAULT 0,
    response_time_ms INTEGER,
    source TEXT NOT NULL DEFAULT 'internal',
    success INTEGER NOT NULL DEFAULT 1,
    error_code TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_search_logs_created ON search_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_search_logs_query ON search_logs(normalized_query);

-- ============================================
-- 11. admin_users — administrateurs
-- ============================================
CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT,
    role TEXT NOT NULL DEFAULT 'editor'
        CHECK (role IN ('admin', 'editor', 'viewer')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login_at TEXT
);

-- ============================================
-- 12. articles_fts — recherche full-text
-- ============================================
CREATE VIRTUAL TABLE IF NOT EXISTS articles_fts USING fts5(
    article_id UNINDEXED,
    title,
    excerpt,
    content,
    tokenize = 'unicode61 remove_diacritics 2'
);
