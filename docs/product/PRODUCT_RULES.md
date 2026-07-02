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
