# Product Rules — Bobo News

## Principe

Chaque composant doit avoir une règle métier claire.

## Homepage Hero

Entrée : articles publiés.  
Filtre : score ≥ 85, publié depuis moins de 12 h.  
Tri : score puis fraîcheur.  
Sortie : 1 article principal.

## À la une

Entrée : articles publiés.  
Filtre : score ≥ 80.  
Tri : score décroissant puis date.  
Sortie : 4 à 6 articles.

## Dernières actualités

Entrée : articles publiés.  
Tri : date décroissante.  
Sortie : 10 articles.

## En continu

Entrée : articles publiés ou flashs courts.  
Filtre : publié depuis moins de 24 h.  
Tri : date décroissante.  
Sortie : timeline.

## Dossiers

Entrée : dossiers manuels ou semi-automatiques.  
Tri : importance et activité récente.

## Publicités

Chaque emplacement est un slot dynamique : homepage, category, article_top, article_middle, sidebar, footer.

## Volume éditorial (règle en vigueur)

Bobo News vise **5 articles par catégorie et par jour**, soit **35 articles par jour** (7 catégories × 5), tout en conservant une exigence éditoriale stricte. Minimum temporaire 3/catégorie, maximum recommandé 7/catégorie. Le quota ne force jamais la publication d'un article de score < 60 ; une catégorie déjà complète n'accepte qu'un sujet majeur (score ≥ 90).
