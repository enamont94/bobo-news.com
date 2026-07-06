# PRD — Bobo News

## 1. Résumé produit

Bobo News est une plateforme média généraliste permettant de publier automatiquement et manuellement des articles d’actualité.

Le produit combine :

- une interface publique de média ;
- un back-office éditorial ;
- une récupération automatique de flux RSS ;
- un moteur de scoring ;
- une génération d’articles ;
- une gestion publicitaire ;
- un assistant IA contextuel ;
- une architecture Vercel + Cloudflare.

L’objectif est de publier chaque jour entre **10 et 20 articles**, tout en conservant une qualité éditoriale crédible.

## 2. Problème à résoudre

Créer un média d’actualité nécessite normalement une équipe de veille, une équipe éditoriale, une équipe SEO, une équipe technique et une équipe analytics.

Bobo News doit automatiser une partie de ces fonctions sans perdre en crédibilité.

Le vrai problème est de décider :

- quoi publier ;
- quand publier ;
- pourquoi publier ;
- dans quelle catégorie ;
- avec quel niveau d’importance ;
- avec quelle image ;
- avec quel angle ;
- avec quelle structure éditoriale.

## 3. Objectifs

### Objectif principal

Créer une plateforme média capable de publier automatiquement des articles d’actualité importants, neutres et lisibles.

### Objectifs secondaires

- Avoir un site public crédible.
- Avoir un back-office clair.
- Publier 5 articles par catégorie et par jour (35 articles/jour, 7 catégories × 5).
- Automatiser la récupération RSS.
- Mettre en place un scoring éditorial.
- Publier automatiquement les sujets avec un score ≥ 80.
- Prévoir des espaces publicitaires.
- Prévoir un assistant IA sur les articles.
- Garder une architecture simple et peu coûteuse.

## 4. Non-objectifs du MVP

Le MVP ne vise pas encore à :

- gérer une grande rédaction multi-utilisateurs ;
- créer une application mobile native ;
- lancer une newsletter complète ;
- gérer des commentaires publics ;
- gérer une plateforme multi-médias ;
- faire du live vidéo ;
- intégrer tous les réseaux sociaux ;
- créer un système premium complet.

## 5. Utilisateurs cibles

### Lecteur

Le lecteur vient sur Bobo News pour comprendre rapidement les informations importantes de la journée.

### Administrateur

L’administrateur gère le média : articles, sources, scoring, médias, publicités, statistiques et paramètres.

### Système automatisé

Le système agit comme une rédaction automatisée : il surveille, score, génère, publie ou ignore.

## 6. Fonctionnalités MVP

### Site public

- Homepage.
- Pages catégories.
- Pages articles.
- Header.
- Navigation.
- Recherche.
- Footer.
- Publicités.
- À la une.
- Dernières actualités.
- En continu.
- Dossiers.
- Vidéos à la une.
- Responsive desktop/tablette/mobile.

### Back-office

- Connexion admin.
- Dashboard.
- Liste des articles.
- Création d’article.
- Édition d’article.
- Statut brouillon/publié/programmé.
- Gestion des catégories fixes.
- Gestion des sources RSS.
- Gestion des médias.
- Gestion des publicités.

### Automatisation RSS

- Ajout de flux RSS.
- Récupération automatique.
- Détection des nouveaux articles.
- Déduplication.
- Classification par catégorie.
- Scoring.
- Publication automatique si score ≥ 80.

### IA éditoriale

- Génération d’article : minimum bloquant 10 000 caractères (cible 10 000 à 14 000).
- Reformulation neutre.
- Titre.
- Chapô.
- Contexte.
- Faits.
- Synthèse.
- Métadonnées SEO.
- Image associée ou générée.

### Assistant IA

- Présent sur les pages article.
- Réponses limitées au sujet consulté.
- Préparation future d’une limite de 5 requêtes gratuites.

## 7. Contraintes techniques

```txt
Frontend public : Vercel
Back-office : Vercel
API : Cloudflare Workers
Base de données : Cloudflare D1
Stockage médias : Cloudflare R2
Jobs : Cloudflare Cron
Files d’attente : Cloudflare Queues
IA : Cloudflare Workers AI si possible
```

## 8. Critères d’acceptation

Le MVP est validé si :

- le site public est fonctionnel ;
- la homepage ressemble à un vrai média ;
- les pages catégories sont cohérentes ;
- les pages articles sont lisibles ;
- le back-office permet de gérer les articles ;
- les flux RSS peuvent être ajoutés ;
- les articles sont scorés ;
- les articles avec score ≥ 80 peuvent être publiés ;
- les publicités ont des emplacements prévus ;
- le site est responsive ;
- l’architecture est maintenable.

## 9. Décisions validées

- Catégories fixes.
- 5 articles par catégorie et par jour (35 articles/jour au total).
- Publication automatique si score ≥ 80.
- Articles : minimum 10 000 caractères pour toute publication (contrainte bloquante).
- Assistant IA sur les pages article.
- Back-office idéalement sur `admin.bobonews.com`.
- Fallback possible sur `/admin`.
- Site hébergé sur Vercel.
- Automatisation et data via Cloudflare.
