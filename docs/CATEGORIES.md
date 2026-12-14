# Catégories — registre officiel

Une seule source de vérité : `packages/categories` (`@bobo/categories`).

| Client | Comment il lit le registre |
|---|---|
| Site Next.js (`apps/web`) | import direct (`transpilePackages`) via `src/config/categories.ts` |
| Worker d'automatisation (`apps/worker`) | import direct (bundle esbuild) ; sert `GET /api/categories` |
| Studio (gestion.bobo-news.com) | copie générée `src/categories/{registry,classify}.ts` (`scripts/sync-categories.mjs`, empreinte vérifiée par les tests) + réglages lus sur `GET /api/categories` |
| Réseaux sociaux, carrousels, pastilles photo | libellé et couleur du registre (Studio, `brand-assets.generated.ts`) |

Aucune autre liste de catégories n'existe dans le code : composants, agents, workers et panels lisent le registre.

## Taxonomie

15 catégories principales, slug = identifiant stable :

`france` · `international` · `politique` · `economie` · `societe` · `faits-divers` · `justice` · `sport` · `culture` · `divertissement` · `technologie` · `science` · `sante` · `environnement` · `lifestyle`

Chaque entrée porte : nom, slug, description, icône, couleur, ordre, statut, alias historiques, sous-catégories (avec leurs règles), règles de classification, hashtags, objectif quotidien.

Exemples de sous-catégories : Sport → Football, Tennis, Formule 1, Basketball… ; Culture → Cinéma, Musique, Littérature, Art ; Divertissement → Télévision, Streaming, Célébrités ; Technologie → Intelligence artificielle, Cybersécurité, Innovation ; Économie → Entreprises, Finance, Emploi, Immobilier.

**Aucune catégorie principale n'est créée automatiquement.** La table `categories` ne contient que des *réglages* (objectif, ordre, statut, règles et sous-catégories supplémentaires) ; une ligne hors registre est ignorée et supprimée par la migration.

## Classification (`classifyArticle`)

Déterministe et explicable (aucun appel IA, coût nul) :

- règles du registre pondérées : titre ×3, chapô ×2, texte ×1 (plafonné) ; sous-catégories ×1,2 ;
- **une seule catégorie principale** ; les sous-catégories d'autres catégories deviennent des classifications secondaires (`topics`, ex. « Retraites » pour une réforme classée Politique) ;
- pays et entités sont des **métadonnées** (`countries`, `entities`), jamais la catégorie : un pays étranger dans le titre oriente vers International seulement à défaut d'un thème plus fort ; la vie politique d'un pays étranger relève d'International ; « France » n'est retenue que sans thème dominant ;
- `confidence` (0–1) et `reason` (justification lisible) ; sous 0,45 → `review` : la rubrique proposée est conservée et l'article apparaît dans Admin → Catégories → « Classifications à valider ».

Où elle s'applique : à l'ingestion (chaque élément RSS, la rubrique du flux n'étant qu'une indication), à la rédaction (article rédigé, avant enregistrement), dans le Studio (veille), et dans les contrôles du site (`validateCategoryAssignment`).

## Pilotage éditorial (`coverageReport`)

Compare la production du jour aux objectifs (au prorata de l'heure, fenêtre 6 h – 22 h) : `late`, `under`, `over`, `no_news`, `inactive`. Une catégorie n'est **prioritaire que si des sujets frais existent** (clusters des dernières 24 h) : aucun article n'est commandé pour remplir un quota. Les sujets redondants (titres proches dans une même catégorie) sont signalés.

Objectifs par défaut : 18 articles/jour (1 par heure), modifiables dans Admin → Catégories ; un objectif à 0 retire la catégorie de la rotation.

## Administration

Page unique **Admin → Catégories** (`/admin/categories`) : tableau compact (publiés, brouillons, aujourd'hui/objectif, programmés, erreurs, dernière publication, volume 7 jours et part, statut de couverture), filtres, détail dépliable pour modifier objectif, ordre, statut, règles supplémentaires et sous-catégories ; file des classifications à valider.

Routes Worker : `GET /api/categories` (public, cache 5 min), `GET /admin/categories`, `PATCH /admin/categories/:id`, `GET /admin/categories/review`, `POST /admin/categories/review/:id`.

Statistiques : préagrégées dans `category_stats` (3 `GROUP BY` servis par les index, 15 upserts en un batch), recalculées au plus toutes les 10 minutes par le cron (budget D1 « ok » seulement).
« Erreurs bloquantes » ne compte que les brouillons des 48 dernières heures portant un `publication_blocked_reason` : l'arriéré ancien abandonné n'est pas une erreur actionnable.

Migration en production (14/12/2026) : brouillons et articles via `0019` généré par `scripts/migrate-categories.ts` ; `clusters`, `raw_items` et `sources` (tout l'historique) renommés par lots de 3 000 lignes.

## URL publiques

Canonique : `/<slug>`. Redirections **301** : `/categories/<slug>` → `/<slug>` ; ancien slug `/tech` et `/categories/tech` → `/technologie`. Les URL d'articles (`/articles/<slug>`) ne contiennent pas la catégorie : aucun article ne change d'adresse.

## Migration des données

1. `migrations/0018_category_registry.sql` : réglages, 15 lignes, colonnes de classification (`subcategory`, `category_confidence`, `category_review`, `category_reason`, `category_legacy`), table `category_stats`.
2. `scripts/migrate-categories.ts` : à partir d'un export en lecture seule, **simulation** (rapport AVANT/APRÈS, flux, échantillons) puis SQL idempotent (chaque ligne n'est modifiée que si `category_legacy` est vide ; la valeur d'origine y est sauvegardée). Règle prudente : conversion du libellé hérité ; reclassement seulement si le moteur est net (confiance ≥ 0,65, score au moins double, signal dans le titre ou le chapô) et jamais vers France ou International.
3. Sujets et éléments RSS des 3 derniers jours et sources : conversion simple. Les plus anciens (journaux techniques) gardent leur libellé, résolu à la lecture par `resolveCategory`.

### Rollback

```sql
UPDATE article_drafts SET category = category_legacy, category_legacy = NULL, subcategory = NULL,
  category_confidence = NULL, category_review = 0, category_reason = NULL WHERE category_legacy IS NOT NULL;
UPDATE articles SET category = category_legacy, category_legacy = NULL WHERE category_legacy IS NOT NULL;
```

puis redéployer la version précédente du Worker et du site. Testé en local : retour exact aux 14 valeurs d'origine, puis nouvelle migration identique.

## Mettre à jour le registre

Modifier `packages/categories/src/registry.ts`, lancer `npm test` (paquet, Worker), régénérer les pastilles (`python3 scripts/generate-brand-assets.py`) si une catégorie change de nom, puis dans le Studio `node scripts/sync-categories.mjs ../bobo-news.com`.
