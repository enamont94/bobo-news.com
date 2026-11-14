-- Colonnes des garde-fous éditoriaux (sujets sensibles, validation humaine).
-- Appliquées en production le 14/11/2026 ; ajoutées aussi à l'exécution par ensureEditorialGuardColumns.
ALTER TABLE article_drafts ADD COLUMN sensitive_topic INTEGER NOT NULL DEFAULT 0;
ALTER TABLE article_drafts ADD COLUMN human_approved_at TEXT;
