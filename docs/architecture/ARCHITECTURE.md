# Architecture — Bobo News

## Vue d’ensemble

Bobo News utilise une architecture hybride :

- Vercel pour le site public et l’admin.
- Cloudflare pour DNS, API Workers, D1, R2, Queues, Cron et Workers AI.

## Domaines

```txt
bobonews.com            → site public
admin.bobonews.com      → back-office
api.bobonews.com        → API Worker
assets.bobonews.com     → médias R2
```

Fallback possible : `/admin`.

## Monorepo recommandé

```txt
apps/web
apps/admin
workers/api
workers/rss-ingestor
workers/article-generator
workers/ai-assistant
packages/ui
packages/shared
packages/db
docs
```

## Flux principal

```txt
RSS → Worker Cron → D1 rss_items → Queue → scoring → génération → articles → Vercel public
```

## Principes

- Séparer site public, admin, API et jobs.
- Garder une architecture simple au départ.
- Prévoir la scalabilité sans surcomplexifier.
