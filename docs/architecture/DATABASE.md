# Database — Bobo News

## Base cible

Cloudflare D1 pour le MVP.

## Tables principales

- users
- categories
- articles
- article_versions
- rss_sources
- rss_items
- scoring_decisions
- media_assets
- ads
- events
- entities
- article_entities
- chat_sessions
- chat_messages
- article_metrics

## Articles

Champs recommandés :

- id
- title
- slug
- excerpt
- content
- category_id
- status
- score
- source_url
- source_name
- image_id
- published_at
- updated_at
- created_at
- seo_title
- seo_description

## Indexes importants

- articles.slug
- articles.status
- articles.category_id
- articles.published_at
- rss_items.guid
- rss_items.source_url
- scoring_decisions.article_id
