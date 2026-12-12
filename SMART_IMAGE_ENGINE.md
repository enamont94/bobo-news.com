# Spécifications : SMART IMAGE ENGINE V2

> **Remplacé** pour le Worker par le moteur photo v5 : voir `docs/media/PHOTO-ENGINE-V5.md`. Le « Fallback SVG Maison » n'est plus utilisé : un article sans photo conforme passe en IMAGE_PENDING.

Ce document présente l'architecture du nouveau moteur photographique de Bobo News conçu pour fonctionner avec un budget de 0€, en s'appuyant sur les recommandations du cahier des charges.

## 1. Recherche photographique multisources

Au lieu de scraper Google Images de manière instable et juridiquement risquée, le système s'appuie désormais sur une architecture modulaire :

1.  **Wikimedia Commons API (Intégrée)** :
    *   **Statut :** Implémenté (`apps/web/src/lib/server/wikimedia-scraper.ts`).
    *   **Avantages :** 100% gratuit, pas d'API key, images de haute qualité documentées, licences Creative Commons garanties, requêtes illimitées (dans le respect du User-Agent).
2.  **Images sources RSS** :
    *   Le pipeline d'ingestion conserve l'image originale si elle provient d'un domaine autorisé et non bloqué (vérifié via `BLOCKED_IMAGE_DOMAINS`).
3.  **Fallback SVG Maison (Intégré)** :
    *   En cas d'échec de toutes les sources, le système ne plante plus mais assigne de façon déterministe une illustration SVG propre à la catégorie de l'article, garantissant une intégrité visuelle sans faille.
4.  **Extensions possibles** : Openverse, Unsplash (nécessitent des clés d'API gratuites avec quotas, facilement intégrables via de nouveaux modules dans `apps/web/src/lib/server/`).

## 2. Analyse Sémantique

Le pipeline actuel se base sur le titre et les tags. Pour aller plus loin (budget 0€), nous pouvons :
*   Utiliser **Cloudflare Workers AI** (inclus dans la formule Workers) pour extraire les entités nommées (Lieux, Personnes) lors de l'ingestion du brouillon.
*   Traduire la requête en anglais pour Wikimedia afin d'augmenter le bassin de résultats.

## 3. Validation des Droits & Crédits

Le composant `downloadAndOptimize` gère désormais le téléchargement et le redimensionnement.
Le scraper Wikimedia extrait dynamiquement les métadonnées :
*   Auteur (`Artist` ou `Credit`).
*   Licence (`LicenseShortName` ou `UsageTerms`).
*   Ces données sont injectées dans la table `articles` via la colonne `image_credit` sous la forme : `Auteur (Licence)`.
*   L'affichage des crédits est déjà géré par le composant React `ArticleImage`.

## 4. Tableau de Bord Administratif (Médiathèque)

Pour piloter cela, une nouvelle route `apps/web/src/app/(admin)/admin/media/page.tsx` doit être développée. Elle présentera :
*   Une grille listant les articles récents avec le statut de leur image (`spécifique`, `wikimedia`, `fallback`, `source`).
*   Une interface permettant de saisir manuellement une URL d'image libre de droits ou de lancer une recherche manuelle pour écraser le *fallback* automatique.
*   Un système de validation permettant de mettre en quarantaine les articles dont le score de pertinence d'image est faible.

## 5. Déploiement & Fiabilité

Le système de remplacement des images a été corrigé et fiabilisé sur la branche `feature/smart-image-engine`. Le script de réparation massive `scripts/repair-images.ts` a été testé avec succès pour patcher l'existant.
Aucun appel vers des scrapers externes illégaux n'est conservé. Le stockage se fait 100% sur le bucket R2/Cloudflare existant via l'API Worker.

## 6. Mode « Google uniquement » (par défaut)

`IMAGE_SOURCE_MODE` (secret/variable du Worker) : `google` (défaut) ou `licensed`.

* `google` : seules les photos de Google Images (Serper, Google CSE, Apify, scraper, Bright Data — premier fournisseur disponible, quota quotidien géré) sont utilisées. Wikimedia, Openverse, Pexels et les photos d'articles sources sont désactivés.
* Aucun logo/filigrane : adresses et titres filtrés (logo, icon, watermark, banner…), banques d'images et réseaux sociaux exclus, médias concurrents exclus, minimum 1200×675, puis relecture visuelle des pixels (logo de chaîne, filigrane, texte incrusté, image générée) avec refus au moindre doute.
* Sans photo valable, l'article garde le visuel éditorial neutre (jamais d'image douteuse).
* **Droits** : Google Images ne donne aucune licence. Les photos sont enregistrées avec la notice « Google Images — droits non vérifiés » ; le risque de réclamation est à la charge de l'éditeur. Repasser à `IMAGE_SOURCE_MODE=licensed` rétablit les archives libres.
* Outil de récupération/remplacement des photos existantes : `npm run images:google -- --limit=20 [--category=...] [--article-id=...] [--dry-run]` (nécessite `ADMIN_SECRET`).
