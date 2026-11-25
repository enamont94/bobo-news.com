// Shared by the scheduler and monitoring: waiting drafts must remain eligible.
export const PHOTO_TRACKED_WHERE = `(status IN ('published', 'draft', 'ready', 'reviewed', 'review_pending', 'scheduled'))`;
// Un visuel éditorial ou une image générée par IA (aucune photo internet
// retenue, quota épuisé) est retenté toutes les 6 h pour trouver une vraie photo.
export const PHOTO_PENDING_WHERE = `${PHOTO_TRACKED_WHERE} AND (COALESCE(image_strategy, '') <> 'v4' OR (image_kind = 'editorial' AND datetime(COALESCE(image_search_completed_at, updated_at, '1970-01-01')) <= datetime('now', '-6 hours')))`;
export const PHOTO_DUE_WHERE = `${PHOTO_PENDING_WHERE} AND (COALESCE(image_strategy, '') NOT IN ('v4-queued', 'v4-retry') OR datetime(COALESCE(image_search_completed_at, updated_at, '1970-01-01')) <= datetime('now', '-1 hour'))`;

const INTERNET_PROVIDERS_SQL = ["google-cse", "google-playwright", "apify", "bright-data"].map((provider) => `'${provider}'`).join(", ");

// Aggregate directly against each table so the shared pending predicate always
// has access to every source column it references.
function photoStrategyCountsFor(table: "articles" | "article_drafts") {
  return `SELECT
    COUNT(CASE WHEN status = 'published' THEN 1 END) AS published,
    COUNT(CASE WHEN image_strategy = 'v4' THEN 1 END) AS replaced,
    COUNT(CASE WHEN image_strategy = 'v4-queued' THEN 1 END) AS queued,
    COUNT(CASE WHEN image_strategy = 'v4-retry' THEN 1 END) AS kept,
    COUNT(CASE WHEN ${PHOTO_PENDING_WHERE} AND COALESCE(image_strategy, '') NOT IN ('v4-retry', 'v4-queued') THEN 1 END) AS remaining,
    COUNT(CASE WHEN status = 'published' AND (image_url IS NULL OR TRIM(image_url) = '') THEN 1 END) AS without_photo,
    COUNT(CASE WHEN image_strategy = 'v4' AND image_search_provider IN (${INTERNET_PROVIDERS_SQL}) THEN 1 END) AS internet,
    COUNT(CASE WHEN image_strategy = 'v4' AND image_search_provider = 'bobo-ai' THEN 1 END) AS ai_generated
  FROM ${table}
  WHERE ${PHOTO_TRACKED_WHERE}`;
}

export const PHOTO_STRATEGY_COUNTS_SQL = `SELECT
  SUM(published) AS published,
  SUM(replaced) AS replaced,
  SUM(queued) AS queued,
  SUM(kept) AS kept,
  SUM(remaining) AS remaining,
  SUM(without_photo) AS without_photo,
  SUM(internet) AS internet,
  SUM(ai_generated) AS ai_generated
FROM (
  ${photoStrategyCountsFor("articles")}
  UNION ALL
  ${photoStrategyCountsFor("article_drafts")}
)`;

export const PHOTO_STRATEGY_RECENT_SQL = `SELECT
  id, title, slug, image_url, image_credit, image_search_provider AS provider,
  image_source_page AS source_page, updated_at
FROM article_drafts WHERE image_strategy = 'v4' AND status = 'published'
ORDER BY updated_at DESC LIMIT 12`;
