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
