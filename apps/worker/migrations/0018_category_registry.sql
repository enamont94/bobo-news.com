-- Migration 0018 — Registre officiel des catégories (@bobo/categories).
--
-- 1. La table categories devient le stockage des RÉGLAGES d'administration fusionnés avec le
--    registre (objectif quotidien, ordre, statut, règles et sous-catégories supplémentaires).
--    Elle ne crée jamais de catégorie principale : seules les 15 catégories du registre existent.
-- 2. Colonnes de classification sur les articles (sous-catégorie, confiance, justification,
--    validation humaine) et sauvegarde de la valeur d'origine (category_legacy) pour le rollback.
-- 3. Statistiques préagrégées par catégorie (category_stats), recalculées par le cron.
-- Rollback : voir docs/CATEGORIES.md (UPDATE ... SET category = category_legacy).

ALTER TABLE categories ADD COLUMN daily_target INTEGER;
ALTER TABLE categories ADD COLUMN color TEXT;
ALTER TABLE categories ADD COLUMN icon TEXT;
ALTER TABLE categories ADD COLUMN extra_keywords TEXT;
ALTER TABLE categories ADD COLUMN subcategories_json TEXT;

-- « tech » est remplacé par « technologie » (redirection 301 côté site).
DELETE FROM categories WHERE id = 'tech';

INSERT INTO categories (id, slug, label, description, is_active, display_order, daily_target, color, icon) VALUES
    ('france', 'france', 'France', 'L''actualité générale en France : régions, vie quotidienne, institutions locales.', 1, 1, 2, '#1d4ed8', 'flag'),
    ('international', 'international', 'International', 'Les grands événements dans le monde et leurs conséquences.', 1, 2, 2, '#0e7490', 'globe'),
    ('politique', 'politique', 'Politique', 'Institutions, partis, élections, décisions publiques et campagnes.', 1, 3, 2, '#b91c1c', 'landmark'),
    ('economie', 'economie', 'Économie', 'Entreprises, emploi, pouvoir d''achat, finance et immobilier.', 1, 4, 1, '#a16207', 'trending-up'),
    ('societe', 'societe', 'Société', 'Éducation, transports, religion, mobilisations et vie quotidienne.', 1, 5, 1, '#7c3aed', 'users'),
    ('faits-divers', 'faits-divers', 'Faits divers', 'Accidents, disparitions, drames et enquêtes en cours.', 1, 6, 1, '#be123c', 'siren'),
    ('justice', 'justice', 'Justice', 'Procès, décisions de justice, enquêtes judiciaires et droit.', 1, 7, 1, '#334155', 'scale'),
    ('sport', 'sport', 'Sport', 'Compétitions, résultats et grands événements sportifs.', 1, 8, 2, '#15803d', 'trophy'),
    ('culture', 'culture', 'Culture', 'Cinéma, musique, littérature, arts et patrimoine.', 1, 9, 1, '#a21caf', 'palette'),
    ('divertissement', 'divertissement', 'Divertissement', 'Télévision, streaming, célébrités et jeux vidéo.', 1, 10, 1, '#db2777', 'tv'),
    ('technologie', 'technologie', 'Technologie', 'Intelligence artificielle, numérique, cybersécurité et innovation.', 1, 11, 1, '#4f46e5', 'cpu'),
    ('science', 'science', 'Science', 'Recherche, espace, découvertes et grandes questions scientifiques.', 1, 12, 1, '#0369a1', 'atom'),
    ('sante', 'sante', 'Santé', 'Médecine, hôpital, prévention et santé publique.', 1, 13, 1, '#0f766e', 'heart-pulse'),
    ('environnement', 'environnement', 'Environnement', 'Climat, biodiversité, énergie et pollutions.', 1, 14, 1, '#16a34a', 'leaf'),
    ('lifestyle', 'lifestyle', 'Lifestyle', 'Consommation, gastronomie, voyage, mode et bien-être.', 1, 15, 0, '#ea580c', 'sparkles')
ON CONFLICT(id) DO UPDATE SET label = excluded.label, description = excluded.description,
  display_order = excluded.display_order, daily_target = COALESCE(categories.daily_target, excluded.daily_target),
  color = excluded.color, icon = excluded.icon, updated_at = CURRENT_TIMESTAMP;

ALTER TABLE article_drafts ADD COLUMN subcategory TEXT;
ALTER TABLE article_drafts ADD COLUMN category_confidence REAL;
ALTER TABLE article_drafts ADD COLUMN category_review INTEGER NOT NULL DEFAULT 0;
ALTER TABLE article_drafts ADD COLUMN category_reason TEXT;
ALTER TABLE article_drafts ADD COLUMN category_legacy TEXT;
ALTER TABLE articles ADD COLUMN subcategory TEXT;
ALTER TABLE articles ADD COLUMN category_legacy TEXT;

CREATE INDEX IF NOT EXISTS idx_drafts_category_review ON article_drafts(category_review) WHERE category_review = 1;

CREATE TABLE IF NOT EXISTS category_stats (
  category TEXT PRIMARY KEY,
  published INTEGER NOT NULL DEFAULT 0,
  drafts INTEGER NOT NULL DEFAULT 0,
  published_today INTEGER NOT NULL DEFAULT 0,
  scheduled INTEGER NOT NULL DEFAULT 0,
  blocked INTEGER NOT NULL DEFAULT 0,
  review INTEGER NOT NULL DEFAULT 0,
  last_published_at TEXT,
  published_7d INTEGER NOT NULL DEFAULT 0,
  candidates INTEGER NOT NULL DEFAULT 0,
  computed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
