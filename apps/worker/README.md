# Bobo News Worker

Worker Cloudflare versionné pour l'API et les automatisations Bobo News.

## Worker

- Nom Cloudflare : `bobonews-automation`
- URL actuelle : `https://bobonews-automation.nessimrami123.workers.dev`
- Entrée : `src/index.ts`

## Bindings requis

Définis dans `wrangler.toml` :

- `DB` : base Cloudflare D1
- `NEWS_QUEUE` : producer Queue vers `bobonews-news-queue`
- consumer Queue : `bobonews-news-queue`

Secrets/variables à configurer dans Cloudflare, hors Git :

- `OPENROUTER_API_KEY` : secret Cloudflare
- `OPENROUTER_MODEL` : variable Cloudflare

Remplacer aussi `database_id = "REPLACE_WITH_D1_DATABASE_ID"` dans `wrangler.toml` avant déploiement.

## Routes disponibles

- `GET /health`
- `GET /db-test`
- `POST /queue-test`
- `GET /sources/schema`
- `POST /sources/seed`
- `GET /sources`
- `GET /raw-items/schema`
- `POST /ingest`
- `GET /raw-items`
- `POST /queue-ingest`
- `GET /ingest/status`
- `GET /clusters/schema`
- `GET /cluster-items/schema`
- `GET /article-drafts/schema`
- `POST /cluster`
- `GET /clusters`
- `GET /clusters/:id`
- `GET /cluster/status`
- `POST /queue-cluster`
- `POST /draft`
- `GET /drafts`
- `GET /drafts/:id`
- `GET /draft/status`
- `POST /queue-draft`
- `POST /publish`
- `GET /articles`
- `GET /articles/:slug`
- `GET /publish/status`

## Route articles

`GET /articles` retourne uniquement les articles avec `status = 'published'`.

`GET /articles?category=Science` filtre côté D1 si la catégorie est autorisée.

Catégories autorisées :

- France
- International
- Tech
- Sport
- Politique
- Science
- Culture

## Commandes

Depuis `apps/worker` :

```bash
npm install
npm run typecheck
npm run dev
npm run deploy
```

Depuis la racine :

```bash
npm --prefix apps/worker run typecheck
npm --prefix apps/worker run deploy
```

## Déploiement

Ne pas déployer avant authentification :

```bash
npx wrangler login
```

Puis :

```bash
npm --prefix apps/worker run deploy
```

## Tests manuels après déploiement

```bash
curl https://bobonews-automation.nessimrami123.workers.dev/articles
curl "https://bobonews-automation.nessimrami123.workers.dev/articles?category=Science"
curl "https://bobonews-automation.nessimrami123.workers.dev/articles?category=France"
curl "https://bobonews-automation.nessimrami123.workers.dev/articles?category=Sport"
curl "https://bobonews-automation.nessimrami123.workers.dev/articles?category=Tech"
```

Résultat attendu actuellement :

- `/articles` : 4 articles
- `/articles?category=Science` : 2 articles
- `/articles?category=France` : 1 article
- `/articles?category=Sport` : 1 article
- `/articles?category=Tech` : tableau vide
