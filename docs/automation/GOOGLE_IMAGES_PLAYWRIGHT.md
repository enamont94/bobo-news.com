# Google Images Playwright

Le Worker ne lance pas Chromium directement : il appelle la route serveur interne
`/api/internal/image-search` du runtime Node Next.js. Cette route est protégée par
`IMAGE_SCRAPER_SECRET`, ouvre Google Images avec Playwright, accepte le consentement
si nécessaire et renvoie au maximum 12 candidats. Le Worker sélectionne, télécharge,
valide, convertit en WebP et stocke une seule image dans R2.

Variables à configurer dans les deux runtimes :

```env
IMAGE_SCRAPER_ENABLED=true
IMAGE_SCRAPER_URL=https://bobo-news.com/api/internal/image-search
IMAGE_SCRAPER_SECRET=<secret partagé>
IMAGE_SCRAPER_MAX_QUERIES=3
IMAGE_SCRAPER_MAX_RESULTS=12
```

Le secret du Worker se configure avec `npx wrangler secret put IMAGE_SCRAPER_SECRET`.
La route n'est pas exposée au front public et ne renvoie jamais d'URL Google au client.

Rattrapage : `npm run images:backfill -- --limit=50`, avec `--article-id=...`,
`--category=...` ou `--dry-run`.
