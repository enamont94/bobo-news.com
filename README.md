# Bobo News

Bobo News est un media generaliste avec un front Next.js et un Worker Cloudflare versionne pour l'API publique et les automatisations.

## Worker API

URL Worker :

```txt
https://bobonews-automation.nessimrami123.workers.dev
```

Routes publiques utilisees par le front :

- `GET /articles`
- `GET /articles/:slug`
- `GET /articles?category=...`

Routes internes d'automatisation :

- `POST /ingest`
- `POST /cluster`
- `POST /draft`
- `POST /publish`

Les routes internes ne doivent jamais etre appelees depuis le front public. Elles sont protegees par le secret Cloudflare `ADMIN_SECRET` et necessitent :

```txt
Authorization: Bearer <ADMIN_SECRET>
```

Secrets Cloudflare requis, hors Git :

- `ADMIN_SECRET`
- `OPENROUTER_API_KEY`

Variable Cloudflare requise :

- `OPENROUTER_MODEL`

## Commandes

L'admin Next.js (`/admin` et `/api/admin`) utilise HTTP Basic sur HTTPS avec
`ADMIN_USER` (par défaut `admin`) et `ADMIN_PASSWORD`. Ce mot de passe est distinct
de `ADMIN_SECRET`, qui reste réservé aux appels serveur vers le Worker. Sans
`ADMIN_PASSWORD`, l'admin répond `503` et n'expose pas les opérations d'écriture.

Après validation, déployer le Worker avant le front : le front utilise les nouvelles
routes `/articles/search`, `/articles/admin/stats` et la réponse allégée
`/articles?summary=1`. Configurer `ADMIN_PASSWORD` dans Vercel avant le déploiement
du front, puis vérifier le certificat et la redirection de `www.bobo-news.com`.

Front :

```bash
npm run lint
npm run build
```

Worker :

```bash
npm --prefix apps/worker run typecheck
npm --prefix apps/worker run deploy
```
