// Shared by the scheduler and monitoring: waiting drafts must remain eligible.
export const PHOTO_TRACKED_WHERE = `(status = 'published' OR (status IN ('draft', 'ready', 'reviewed', 'review_pending') AND (publication_blocked_reason LIKE 'PHOTO_%' OR image_strategy IN ('v3-retry', 'v3-queued'))))`;
export const PHOTO_PENDING_WHERE = `${PHOTO_TRACKED_WHERE} AND COALESCE(image_strategy, '') <> 'v3'`;
export const PHOTO_DUE_WHERE = `${PHOTO_PENDING_WHERE} AND (COALESCE(image_strategy, '') NOT IN ('v3-queued', 'v3-retry') OR datetime(COALESCE(image_search_completed_at, updated_at, '1970-01-01')) <= datetime('now', '-1 hour'))`;
