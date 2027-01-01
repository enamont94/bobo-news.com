# Bobo News · Site et API

Le site publie les articles, les pages de rubrique et les podcasts. Le Worker alimente le site et les clients mobiles. Il orchestre aussi la préparation éditoriale et le traitement des médias.

Next.js et React dans `apps/web`, TypeScript et Cloudflare Workers dans `apps/worker`. Le registre de référence des rubriques est dans `packages/categories`.

## Installation et développement

Depuis la racine, utiliser Node.js 24 et npm. Exécuter `npm ci`. Copier `.env.example` dans `apps/web/.env.local` et `apps/worker/.dev.vars.example` dans `apps/worker/.dev.vars`. Lancer le Worker et le site dans deux terminaux.

```sh
npm --prefix apps/worker run dev
npm run dev
```

Utiliser le port 8787 pour le Worker local. Configurer les liaisons locales et le schéma D1 avant les essais avec données. Laisser les connecteurs payants désactivés.

## Contrôles

`npm run lint` analyse le site. `npm run typecheck` vérifie les deux applications. `npm test` couvre les rubriques et le Worker. `npm --prefix apps/worker run test:integration` utilise Miniflare. `npm run build` produit le site. Pour vérifier les alias et les pages sur un serveur local, lancer `npm --prefix apps/web run test:routes` avec TEST_BASE_URL défini.

Dans les trois projets, `node scripts/check-config.mjs` contrôle les chemins suivis et les exemples. Consulter [la configuration](docs/environment.md) avant de renseigner les variables.

## Livraison

Vercel construit le site. Le workflow deploy-worker.yml cible le Worker sur les changements correspondants de main. Vérifier les migrations et les files avant fusion.

## Dépannage

Pour une liste vide, vérifier l’origine de lecture et les réponses de GET /articles. Pour une page absente, comparer le slug au chemin canonique et contrôler le statut de publication.

## Écosystème

[Site et API](https://github.com/enamont94/bobo-news.com) · [Studio](https://github.com/enamont94/gestion.bobo-news.com) · [Application mobile](https://github.com/enamont94/Bobo-News.com-App)

[Architecture et flux](docs/architecture.md) · [Sécurité](SECURITY.md) · [Contributions](CONTRIBUTING.md) · [Historique](CHANGELOG.md)
