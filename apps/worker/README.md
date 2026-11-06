# Bobo News Worker

La stratégie éditoriale complète (20 articles par thème, workflow de publication et intégration Serper.dev) est documentée dans [`docs/editorial/ARTICLE_STRATEGY_SERPER.md`](../docs/editorial/ARTICLE_STRATEGY_SERPER.md).

Worker Cloudflare versionne pour l'API et les automatisations Bobo News.

## Worker

- Nom Cloudflare : `bobonews-automation`
- URL actuelle : `https://bobonews-automation.nessimrami123.workers.dev`
- Entree : `src/index.ts`

## Bindings requis

Definis dans `wrangler.toml` :

- `DB` : base Cloudflare D1
- `NEWS_QUEUE` : producer Queue vers `bobonews-news-queue`
- consumer Queue : `bobonews-news-queue`
- `MEDIA_BUCKET` : binding R2 pour persister les images dans `articles/{année}/{mois}/{mediaId}/`
- `MEDIA_PUBLIC_URL` : URL publique du Worker ou du domaine CDN qui sert le préfixe `/media`
- `IMAGES` : Cloudflare Images Transformations utilisé pour produire un unique WebP 1280x720

Secrets/variables a configurer dans Cloudflare, hors Git :

- `ADMIN_SECRET` : secret Cloudflare requis pour les routes internes (`Authorization: Bearer <ADMIN_SECRET>`)
- `OPENROUTER_API_KEY` : secret Cloudflare utilise par la generation LLM
- `OPENROUTER_MODEL` : variable Cloudflare indiquant le modele LLM
- `BRIGHT_DATA_API_KEY` : clé secrète Bright Data, à configurer avec Wrangler
- `APIFY_API` : clé secrète Apify, à configurer avec Wrangler
- `APIFY_API_2` : seconde clé Apify d'un compte autorisé distinct, utilisée en secours
- `APIFY_ACTOR_ID` : Actor Google Images utilisé (`data_api/google-images-scraper-cheap`)
- `BRIGHT_DATA_ZONE` : zone Bright Data utilisée pour la recherche (`bobo_news_images`)
- `BRIGHT_DATA_ENDPOINT` : endpoint Web Access API Bright Data
- `IMAGE_SEARCH_ENABLED` : variable `true` pour activer la recherche d'images
- `IMAGE_SEARCH_TOTAL_LIMIT` : plafond total de crédits Serper pour le compte/article pipeline
- `SERPER_TOTAL_CREDITS` : plafond global de crédits Serper, par défaut 2500

Le secret Bright Data doit être configuré avec `npx wrangler secret put BRIGHT_DATA_API_KEY`.
Ne jamais le commiter dans Git ni l'exposer au navigateur.

Le provider actif du worker est Apify lorsque `APIFY_API` ou `APIFY_API_2` est configuré. Il utilise une
requête visuelle courte, récupère jusqu'à 20 candidats, puis le Worker vérifie, télécharge,
convertit en WebP et stocke l'image dans R2. Une seule recherche est revendiquée par article
(`1 article = 1 photo = 1 requête`) ; le second compte est un failover explicite entre comptes autorisés,
et ne sert pas à contourner les limites ou conditions du fournisseur.

Le dépôt déclare le bucket `bobonews-media`. Il doit être créé une seule fois avant le déploiement :

```toml
[[r2_buckets]]
binding = "MEDIA_BUCKET"
bucket_name = "bobonews-media"
```

Le pipeline refuse désormais de publier une URL distante : si le bucket ou `MEDIA_PUBLIC_URL`
manque, il retourne `storage_not_configured`. Les routes d'administration de la médiathèque
sont authentifiées par `ADMIN_SECRET`.

Chaque article possède `image_search_completed`. Cette valeur est revendiquée avant l'appel
Google Images et devient terminale, y compris en cas d'erreur. Un article ne peut donc consommer
qu'un seul crédit automatiquement. Une nouvelle tentative doit être explicitement réinitialisée
par un outil d'administration.

Migration D1 : `npx wrangler d1 migrations apply bobonews-db --remote`.

Ne jamais commiter les valeurs de secrets dans le repo. Configurer le token avec :

```bash
npx wrangler secret put APIFY_API
npx wrangler secret put APIFY_API_2
```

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

## Protection des routes internes

Les routes internes suivantes exigent le header `Authorization: Bearer <ADMIN_SECRET>` :

- `POST /ingest`
- `POST /cluster`
- `POST /draft`
- `POST /publish`
- `POST /queue-ingest`
- `POST /queue-cluster`
- `POST /queue-draft`
- `POST /sources/seed`

Sans token valide, elles retournent :

```json
{
  "ok": false,
  "error": "Unauthorized"
}
```

avec le status HTTP `401`.

Les routes publiques suivantes restent accessibles sans token :

- `GET /health`
- `GET /articles`
- `GET /articles/:slug`

## Automatisation cron

Les déclencheurs Cloudflare sont déclarés dans `wrangler.toml` :

- À :05 chaque heure, collecte RSS, regroupement et mise en file du contrôle des photos du catalogue.
- À :35, traitement du créneau éditorial de 6 h à 23 h, heure de Paris.
- À :50, seconde tentative du créneau si nécessaire.

Les règles de rotation, de relecture et de validation des droits restent applicables. Le volume publié dépend des contenus conformes et des quotas disponibles. Suivre les photos en attente dans `/admin/images/photo-strategy`.

## Route articles

`GET /articles` retourne uniquement les articles avec `status = 'published'`.

`GET /articles?category=Science` filtre cote D1 si la categorie est autorisee.

Categories autorisees :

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

## Deploiement

Authentification :

```bash
npx wrangler login
```

Deploiement :

```bash
npm --prefix apps/worker run deploy
```

## Tests manuels apres deploiement

```bash
curl https://bobonews-automation.nessimrami123.workers.dev/health
curl https://bobonews-automation.nessimrami123.workers.dev/articles
curl "https://bobonews-automation.nessimrami123.workers.dev/articles?category=Science"
curl "https://bobonews-automation.nessimrami123.workers.dev/articles?category=France"
curl "https://bobonews-automation.nessimrami123.workers.dev/articles?category=Sport"
curl "https://bobonews-automation.nessimrami123.workers.dev/articles?category=Tech"
curl -i https://bobonews-automation.nessimrami123.workers.dev/ingest
```

Resultat attendu actuellement :

- `/articles` : 4 articles
- `/articles?category=Science` : 2 articles
- `/articles?category=France` : 1 article
- `/articles?category=Sport` : 1 article
- `/articles?category=Tech` : tableau vide
- `/ingest` sans token : `401 Unauthorized`
