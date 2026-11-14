// Shared by the scheduler and monitoring: waiting drafts must remain eligible.
export const PHOTO_TRACKED_WHERE = `(status IN ('published', 'draft', 'ready', 'reviewed', 'review_pending', 'scheduled'))`;
// Un visuel éditorial (aucune photo libre trouvée) est retenté toutes les 6 h.
export const PHOTO_PENDING_WHERE = `${PHOTO_TRACKED_WHERE} AND (COALESCE(image_strategy, '') <> 'v4' OR (image_kind = 'editorial' AND datetime(COALESCE(image_search_completed_at, updated_at, '1970-01-01')) <= datetime('now', '-6 hours')))`;
export const PHOTO_DUE_WHERE = `${PHOTO_PENDING_WHERE} AND (COALESCE(image_strategy, '') NOT IN ('v4-queued', 'v4-retry') OR datetime(COALESCE(image_search_completed_at, updated_at, '1970-01-01')) <= datetime('now', '-1 hour'))`;
