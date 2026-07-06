# RSS Engine — Bobo News

## Objectif

Récupérer automatiquement des sujets d’actualité.

## Pipeline

```txt
Source RSS
→ Fetch
→ Parse
→ Normalize
→ Store rss_item
→ Deduplicate
→ Categorize
→ Score
→ Queue generation
```

## Données récupérées

- titre ;
- lien ;
- guid ;
- source ;
- date ;
- résumé ;
- image si disponible ;
- catégorie estimée.

## Déduplication

Comparer :

- URL ;
- GUID ;
- titre normalisé ;
- similarité sémantique future.

## Volume éditorial (règle en vigueur)

Bobo News vise **5 articles par catégorie et par jour**, soit **35 articles par jour** (7 catégories × 5), tout en conservant une exigence éditoriale stricte. Minimum temporaire 3/catégorie, maximum recommandé 7/catégorie. Le quota ne force jamais la publication d'un article de score < 60 ; une catégorie déjà complète n'accepte qu'un sujet majeur (score ≥ 90).
