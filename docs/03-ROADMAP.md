# Roadmap — Bobo News

## Vue d’ensemble

Roadmap globale :

```txt
Phase 0 — Documentation et cadrage
Phase 1 — Site public MVP
Phase 2 — Back-office
Phase 3 — RSS et scoring
Phase 4 — Génération éditoriale IA
Phase 5 — Assistant IA
Phase 6 — Publicité et analytics
Phase 7 — Optimisation et scalabilité
```

## Phase 0 — Documentation et cadrage

Objectif : stabiliser le projet avant le développement.

Livrables :

- `00-README.md`
- `01-PRD.md`
- `02-VISION.md`
- `03-ROADMAP.md`
- `PRODUCT_RULES.md`
- `ARCHITECTURE.md`
- `DATABASE.md`
- `BACKOFFICE.md`
- `RSS_ENGINE.md`
- `SCORING_ENGINE.md`
- `AI_AGENTS.md`
- `EDITORIAL_GUIDELINES.md`

Critères de validation :

- la vision est claire ;
- les catégories sont figées ;
- la stack est validée ;
- les règles de publication sont validées ;
- les wireframes sont documentés ;
- le MVP est découpé ;
- l’agent de code peut exécuter sans inventer le produit.

## Phase 1 — Site public MVP

Pages :

- Homepage.
- Page catégorie France.
- Page catégorie International.
- Page catégorie Tech.
- Page catégorie Sport.
- Page catégorie Politique.
- Page catégorie Science.
- Page catégorie Culture.
- Page article.
- Page recherche.
- Pages légales.

Composants :

- Header.
- Navigation catégories.
- Menu burger.
- Logo.
- Recherche.
- Hero article.
- Articles à la une.
- Dernières actualités.
- En continu.
- Dossiers.
- Vidéos à la une.
- Publicité.
- Footer.
- Cards articles.
- Badges catégories.
- Temps de lecture.
- Date de publication.

## Phase 2 — Back-office MVP

Pages :

- Connexion admin.
- Dashboard.
- Articles.
- Nouvel article.
- Édition article.
- Médias.
- Sources RSS.
- Publicités.
- Paramètres.

Fonctionnalités :

- Créer un article.
- Modifier un article.
- Publier un article.
- Mettre un article en brouillon.
- Programmer un article.
- Choisir une catégorie.
- Ajouter une image.
- Gérer le slug.
- Gérer les métadonnées SEO.

## Phase 3 — RSS et scoring

Pipeline :

```txt
RSS
→ récupération
→ nettoyage
→ déduplication
→ classification
→ scoring
→ décision
→ publication ou rejet
```

## Phase 4 — Génération éditoriale IA

Objectif : générer automatiquement des articles crédibles, neutres et publiables.

## Phase 5 — Assistant IA

Objectif : ajouter un assistant contextuel sur les pages article.

## Phase 6 — Publicité et analytics

Objectif : préparer la monétisation et la mesure de performance.

## Phase 7 — Optimisation et scalabilité

Optimisations :

- Performance.
- Cache.
- SEO avancé.
- Sitemap.
- Open Graph.
- JSON-LD NewsArticle.
- Accessibilité.
- Monitoring.
- Logs.
- Sécurité.
- Rate limiting.
- Gestion des erreurs.

## Priorité immédiate

```txt
1. Finaliser les documents de cadrage
2. Transformer les wireframes en spécifications
3. Définir les règles produit
4. Définir la base de données
5. Définir l’architecture Vercel + Cloudflare
6. Développer le site public
7. Développer le back-office
8. Ajouter RSS
9. Ajouter scoring
10. Ajouter génération IA
```

## Volume éditorial (règle en vigueur)

Bobo News vise **5 articles par catégorie et par jour**, soit **35 articles par jour** (7 catégories × 5), tout en conservant une exigence éditoriale stricte. Minimum temporaire 3/catégorie, maximum recommandé 7/catégorie. Le quota ne force jamais la publication d'un article de score < 60 ; une catégorie déjà complète n'accepte qu'un sujet majeur (score ≥ 90).
