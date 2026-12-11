# Test de charge isolé — lectures D1 selon la taille du catalogue

Environnement : Worker local (`wrangler dev --local`), D1 et R2 simulés localement
(aucune ressource ni aucun quota de production utilisés). Catalogue généré par
`scripts/loadtest/seed.py` ; mesure par `scripts/loadtest/run.sh` à partir du compteur
du Worker (`d1_budget_features`, `meta.rows_read` de chaque requête).

Mesures du 11/12/2026 (lignes D1 lues par scénario) :

| Scénario | 10 000 | 50 000 | 100 000 |
|---|---|---|---|
| Reconstruction complète des 8 listes (rare : > 300 changements) | 6 049 | 7 287 | 8 254 |
| Synchronisation sans changement | 7 | 7 | 7 |
| Liste d'accueil (500 articles) | 3 | 3 | 3 |
| 160 visites de listes (8 rubriques × 20) | 3 | 3 | 3 |
| 10 recherches distinctes | 3 | 3 | 3 |
| Page article ancienne (1re / 2e visite) | 4 / 3 | 3 / 3 | 3 / 3 |
| 50 articles modifiés puis synchronisés (copies, listes, index) | 1 508 | 1 508 | 1 508 |
| Mission Control rafraîchi | 8 | 8 | 8 |

Constats et correctifs issus du test :
- Rubriques : `LOWER(category) = LOWER(?)` faisait relire tous les articles publiés puis
  trier (plan : `USE TEMP B-TREE FOR ORDER BY`). Remplacé par `category = ? COLLATE NOCASE`
  + index `(status, category COLLATE NOCASE, published_at)` : 500 lignes par liste.
- Recherche : 503 tant que le journal `catalog_changes` n'existait pas (base neuve) ;
  le journal est désormais créé à la première lecture.
- Budget : la relecture de la ventilation par fonctionnalité à chaque minute et par
  instance aurait coûté ~40-60 lignes par relecture ; le chemin public ne lit plus que
  le total (1 ligne).
- Index de recherche : 500 articles ajoutés par passage (100 000 articles ≈ 200 passages).
