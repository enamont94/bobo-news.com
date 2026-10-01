# Contrôle qualité éditorial — octobre 2026

## Décisions

Le worker enregistre `editorial_qa_status` et `editorial_qa_reasons_json` dans `articles` et `article_drafts` (migration `0014_editorial_quality.sql`). Les valeurs sont `publish_allowed`, `automatic_correction_required` et `human_review_required`. Les publications manuelles, programmées et automatiques passent par le contrôle du worker. Les cas sensibles et les droits non établis attendent une décision humaine. Une absence d'image est acceptable ; une image trompeuse ne l'est pas.

La page `/admin/qualite` lit `/admin/editorial/quality?limit=100`, qui analyse aussi les anciens articles sans modifier leur contenu. Elle permet de relancer un contrôle unitaire, d'ouvrir l'éditeur et d'accéder à la médiathèque. La recherche Google Images dans la médiathèque est manuelle et ne constitue pas une preuve de droit. Tout remplacement exige un crédit, une licence, une page source et une confirmation humaine.

## Réparation des anciennes publications

1. Déployer le code et la migration worker avant d'utiliser le nouveau tableau de bord. Ne pas lancer les endpoints Next sur un worker resté à l'ancienne version.
2. Examiner `/admin/qualite`, puis effectuer une simulation dans l'outil de réparation. La simulation est le réglage par défaut et n'appelle aucun générateur de contenu ou d'images.
3. Corriger les articles publiés un à un dans l'éditeur, avec vérification des faits et de la source. Le worker ne réécrit jamais automatiquement leur contenu. Toute mutation automatique de brouillon sauvegarde sa version précédente dans `editorial_article_versions`.
4. Relancer le contrôle après correction. Les décisions et leurs raisons restent consultables. Garder la publication humaine pour les arrestations, accusations, conflits, santé, politique et sécurité lorsque les preuves ne suffisent pas.

L'article de Kafolo (`securite-transfrontaliere-arrestation-du-commandement-de-l-attaque-de-kafolo-en-cote-d-ivoire-3778`) porte un logo SCI identifié visuellement sous `cover-c3d3c5941cef07ef.webp`, deux conclusions identiques et une rubrique `science` incohérente. Le frontend et le worker rejettent ce visuel précis. La conclusion et la rubrique demandent une correction humaine, sans modification automatique de la publication en production.

## Limites connues

La correspondance de mots clés et les métadonnées libres ne prouvent ni que la photographie représente l'événement actuel, ni que chaque fait de l'article est exact. Les anciennes images sans licence ou page de provenance enregistrée restent à vérifier. Les recommandations utilisent le titre, la rubrique, les mots clés et la fraîcheur ; aucun graphe d'événements confirmé n'est encore disponible. Le débit de 15 à 20 articles fiables par jour dépend du nombre de sujets documentés et des validations humaines nécessaires. Aucun débit quotidien n'est garanti par les tests.

## Vérification locale

`npm --prefix apps/worker test`, `npm --prefix apps/worker run typecheck`, `npm --prefix apps/web run build`, `npm --prefix apps/web run lint`, `npm --prefix apps/web run test:editorial` et `npm --prefix apps/web run test:routes`.

Les tests et la compilation ne remplacent pas un essai en préproduction avec la migration D1, des sources réelles et les droits des images contrôlés.
