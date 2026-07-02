# Queues — Bobo News

## Objectif

Éviter les traitements bloquants.

## Queues recommandées

- rss-fetch-queue
- scoring-queue
- article-generation-queue
- image-generation-queue
- publication-queue
- analytics-queue

## Règles

- Retry limité.
- Dead letter future.
- Logs systématiques.
- Idempotence obligatoire.
