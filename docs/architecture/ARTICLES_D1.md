# Table `articles` (D1) — modèle canonique, API Worker, migration & seed

> Ajouté lors de la reprise (phases 4→8). La table `articles` est la **source de vérité**
> des articles éditoriaux réels ; `article_drafts` reste réservée au pipeline RSS/IA.

## 1. Modèle

Table D1 `articles` (voir `apps/worker/migrations/0001_create_articles.sql`). Champs JSON
sérialisés : `sections_json`, `sources_json`, `tags_json`, `related_articles_json`.

Contraintes applicatives (Worker) :

- **Catégories** : france, international, tech, sport, politique, science, culture.
- **Statuts** : draft, published, scheduled, archived.
- **Badges** : Nouveau, Mis à jour, En direct, Analyse, Flash, Vidéo.

## 2. Endpoints Worker

Lecture publique (bascule automatiquement sur les drafts publiés tant que `articles` est vide) :

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/articles` (`?category=&limit=`) | Liste des articles publiés |
| GET | `/articles/published` | Alias de la liste publiée |
| GET | `/articles/category/:category` | Publiés d'une rubrique |
| GET | `/articles/:slug` | Article publié par slug |
| GET | `/articles/id/:id` | Article par id |

Écriture (protégée par `Authorization: Bearer ADMIN_SECRET`) :

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/articles` | Créer un article |
| PATCH | `/articles/:id` | Modifier un article |
| POST | `/articles/:id/publish` | Publier (remplit `published_at` si vide) |
| POST | `/articles/:id/unpublish` | Repasser en brouillon |
| POST | `/articles/:id/archive` | Archiver (retiré du public) |
| POST | `/articles/import` | Import/seed en masse (dédup par slug) |

Le secret n'est **jamais** exposé au client : les appels d'écriture passent par des
route handlers Next côté serveur (ex. `apps/web/src/app/api/admin/seed-articles/route.ts`).

## 3. Migration

```bash
# Local
wrangler d1 migrations apply bobonews-db --local
# Production
wrangler d1 migrations apply bobonews-db --remote
```

> Le Worker crée aussi la table au runtime (`ensureArticlesSchema`, idempotent) ;
> la migration versionnée sert de source reproductible et de provisioning explicite.

## 4. Seed depuis les articles mockés

Après déploiement du Worker (`npm --prefix apps/worker run deploy`) et migration :

```bash
# Depuis Vercel (recommandé) : route serveur qui lit articles.mock.ts et importe
curl -X POST https://<domaine-vercel>/api/admin/seed-articles

# Ou directement le Worker avec un batch JSON { "articles": [...] }
curl -X POST https://bobonews-automation.<sub>.workers.dev/articles/import \
  -H "Authorization: Bearer $ADMIN_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"articles":[ ... ]}'
```

L'import déduplique par slug (upsert), conserve statuts/catégories/images/sections/tags.

## 5. Variables d'environnement & feature flags

| Nom | Côté | Rôle |
|---|---|---|
| `NEXT_PUBLIC_BOBONEWS_API_URL` | Vercel | Base URL du Worker |
| `ADMIN_SECRET` | Vercel + Worker | Bearer des endpoints d'écriture |
| `OPENROUTER_API_KEY` | Worker | Génération IA / assistant |
| `ENABLE_ARTICLE_ASSISTANT` | Vercel (serveur) | Active l'assistant IA lecteur (défaut : **off**) |
| `NEXT_PUBLIC_ENABLE_ARTICLE_ASSISTANT` | Vercel (build) | Idem, variante publique |

## 6. Flux

```
Admin (Vercel, server action / route handler)
  → Worker /articles (Bearer ADMIN_SECRET)
    → D1 articles

RSS → raw_items → clusters → article_drafts → scoring
  → si score ≥ 80 → upsert dans articles (à brancher, phase 9)

Public (Vercel) → Worker GET /articles* → D1 articles
  (fallback drafts publiés tant que articles est vide)
```

## 7. Reste à faire (nécessite ton environnement Cloudflare)

- Appliquer la migration `0001` sur D1 (`--remote`).
- Déployer le Worker (`wrangler deploy`).
- Lancer le seed (`/api/admin/seed-articles`).
- Brancher les formulaires `/admin` sur les endpoints CRUD (phase 7).
- Connecter la publication d'un draft (score ≥ 80) à un upsert `articles` (phase 9).
