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
