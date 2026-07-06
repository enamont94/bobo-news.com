# Scoring Engine — Bobo News

## Objectif

Déterminer si un sujet mérite publication.

## Seuils

```txt
Score ≥ 80 : publication automatique
Score 60-79 : brouillon ou validation future
Score < 60 : ignoré
```

## Critères

- Importance.
- Fraîcheur.
- Source.
- Confirmation.
- Impact public.
- Catégorie.
- Événement majeur.
- Potentiel SEO.
- Risque de doublon.

## Sport

- Coupe du Monde : fort.
- Ligue des Champions : fort.
- Finale Coupe de France : fort.
- Ligue 1 classique : faible sauf événement exceptionnel.

## Décision

Toute décision doit être loggée avec explication.

## Volume éditorial (règle en vigueur)

Bobo News vise **5 articles par catégorie et par jour**, soit **35 articles par jour** (7 catégories × 5), tout en conservant une exigence éditoriale stricte. Minimum temporaire 3/catégorie, maximum recommandé 7/catégorie. Le quota ne force jamais la publication d'un article de score < 60 ; une catégorie déjà complète n'accepte qu'un sujet majeur (score ≥ 90).
