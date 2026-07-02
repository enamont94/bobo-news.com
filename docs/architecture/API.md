# API — Bobo News

## Objectif

L’API centralise l’accès aux données entre site public, admin, Workers et automatisations.

## Endpoints publics

- GET /articles
- GET /articles/:slug
- GET /categories
- GET /categories/:slug/articles
- GET /search
- GET /trending
- GET /ads/slot/:slot

## Endpoints admin

- POST /admin/articles
- PATCH /admin/articles/:id
- DELETE /admin/articles/:id
- POST /admin/rss-sources
- PATCH /admin/rss-sources/:id
- GET /admin/scoring-decisions
- POST /admin/ads
- PATCH /admin/settings

## Endpoints automation

- POST /automation/rss/ingest
- POST /automation/scoring
- POST /automation/generate-article
- POST /automation/publish

## Sécurité

- Auth obligatoire pour admin.
- Secret interne pour workers.
- Rate limit sur assistant IA.
