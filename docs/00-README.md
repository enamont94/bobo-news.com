# Bobo News — Documentation centrale

## Présentation

Bobo News est un média généraliste d’actualité en continu.

L’objectif est de publier chaque jour une sélection d’informations importantes, fiables, hiérarchisées et éditorialement crédibles.

Le projet combine :

- un site public ;
- un back-office éditorial ;
- une récupération automatique de flux RSS ;
- un moteur de scoring éditorial ;
- une génération d’articles ;
- une génération ou sélection d’images ;
- une publication automatique ;
- des emplacements publicitaires ;
- un assistant IA contextuel sur les pages article.

Bobo News ne doit jamais donner l’impression d’être un site généré automatiquement par IA.  
Le rendu doit être sobre, neutre, professionnel et crédible.

## Objectif principal

Publier **5 articles par catégorie et par jour**, soit **35 articles par jour** (7 catégories × 5), tout en conservant une exigence éditoriale stricte.

Le média ne cherche pas à publier le maximum d’articles possible.  
Il cherche à publier les sujets qui méritent réellement d’être lus.

Question centrale du moteur éditorial :

> Cette information mérite-t-elle d’être publiée aujourd’hui sur Bobo News ?

## Catégories

Les catégories sont fixes :

- France
- International
- Tech
- Sport
- Politique
- Science
- Culture

## Stack technique cible

Architecture retenue :

```txt
Vercel
→ hébergement du site public et du back-office

Cloudflare
→ DNS, Workers, D1, R2, Queues, Cron, Workers AI
```

Domaines prévus :

```txt
bobonews.com
→ site public

admin.bobonews.com
→ back-office

api.bobonews.com
→ API Cloudflare Worker

assets.bobonews.com
→ médias et images via Cloudflare R2
```

Fallback possible :

```txt
bobonews.com/admin
→ back-office intégré au site principal si le sous-domaine ralentit le développement
```

## Règles éditoriales principales

Chaque article standard doit respecter :

- longueur **minimum 10 000 caractères** (contrainte bloquante, cible 10 000 à 14 000) ;
- ton journalistique ;
- style neutre ;
- pas de sensationnalisme ;
- pas de fausse information ;
- pas de formulation typique d’une IA ;
- pas de répétitions artificielles ;
- contexte clair ;
- faits hiérarchisés ;
- distinction entre faits confirmés et éléments à confirmer ;
- source ou origine de l’information mentionnée lorsque nécessaire.

## Règle de scoring

Chaque sujet reçoit un score éditorial sur 100.

```txt
Score ≥ 80
→ publication automatique

Score 60 à 79
→ brouillon ou validation humaine future

Score < 60
→ sujet ignoré
```

## Assistant IA

L’assistant IA est prévu sur les pages article.

Il doit répondre uniquement en lien avec :

- l’article consulté ;
- le sujet de l’article ;
- les archives Bobo News ;
- les entités associées au sujet.

À terme, il pourra être limité à **5 requêtes gratuites** afin de servir une stratégie d’acquisition ou de compte utilisateur.

## Principe de développement

Aucune fonctionnalité importante ne doit être codée sans être documentée.

Le projet doit rester :

- simple ;
- lisible ;
- scalable ;
- peu coûteux ;
- responsive ;
- crédible ;
- maintenable.

Bobo News doit être pensé comme une plateforme média durable, pas comme une simple maquette.
