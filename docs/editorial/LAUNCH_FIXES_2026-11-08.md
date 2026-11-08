# Correctifs de pré-lancement — 8 novembre 2026

## Changements

- Crédit dynamique conservant l’auteur et la licence ; champ vide ou ancienne mention DR : `© BoboNews / BoboProd`. Une source connue reste visible. Cette mention ne remplace pas la preuve d’autorisation : les contrôles de droits HD du Worker sont conservés.
- Avertissement lors de l’upload rédacteur ou du choix d’URL admin sous 800 px et hors des formats 16:9/3:2 (tolérance 12 %). Image illisible refusée à l’upload. Avertissements non bloquants sur le cadrage/résolution. Les grilles utilisent déjà un ratio fixe et `object-cover`.
- Reportages : fond distinct, lecteurs YouTube intégrés conservés, badge « Reportage BoboProd ».
- Programmation : dates du navigateur converties en UTC, validation serveur, transfert des brouillons vers la table surveillée par le cron, conservation de la référence média autorisée. Le cron existant vérifie aussi contenu, droits HD, source et texte alternatif ; un échec repasse en brouillon avec motif. Exécution actuelle à :05, :35 et :50 ; délai possible de 30 minutes, sans garantie à la minute.
- Vue 24 h dans `/admin/articles`, créneaux en heure de Paris, plage 6–23 h et liste des prochaines publications.
- Alternance déterministe des rubriques dans les dernières 24 h, date décroissante au sein d’une rubrique. Les filtres de rubrique gardent leur ordre chronologique.
- Public, catégories, recherche, recommandations et RSS : exclusion des dates invalides/futures. Dates D1 sans fuseau interprétées en UTC.
- Open Graph : image HD de l’article en premier, URL absolue ; carte propre à l’article en secours. Les champs SEO personnalisés gardent leur priorité.
- Réseaux dans le header et footer. Priorité aux comptes BoboNews configurés, puis aux variables `NEXT_PUBLIC_BOBOPROD_X_URL`, `NEXT_PUBLIC_BOBOPROD_FACEBOOK_URL`, `NEXT_PUBLIC_BOBOPROD_INSTAGRAM_URL`, `NEXT_PUBLIC_BOBOPROD_YOUTUBE_URL`. Chaîne YouTube du catalogue en secours. Les autres adresses n’ont pas été inventées ; elles doivent être renseignées. Liens BoboProd avec le titre demandé.

## Revue staging

Branche dédiée et PR vers main ; aucune fusion ni déploiement production demandé dans cette livraison. Le workflow `Launch quality checks` teste les fonctions de qualité média, les métadonnées, les dates, le calendrier et le Worker, puis construit Next.js.

Vercel peut créer la preview de la branche selon l’intégration GitHub existante. Une preview web pointant vers le Worker de production ne constitue pas un staging backend isolé. Pour tester les écritures et le cron, configurer un Worker, D1 et R2 de staging et définir `BOBONEWS_API_URL` et `ADMIN_SECRET` côté preview. Ne pas utiliser les actions de publication/réparation contre la production pendant la revue.

À vérifier sur ce staging : upload petite image et image carrée, auteur/licence personnalisés, programmation d’un brouillon avec média autorisé, publication au prochain passage cron, blocage des médias sans droits, aperçu Open Graph de deux articles distincts, mobile et desktop. Les tests automatisés ne prouvent pas à eux seuls le bon fonctionnement d’un cron déployé ni l’accessibilité externe des images.

Les données de production n’ont pas été réécrites : le filtrage empêche l’affichage des dates futures ; leur correction éventuelle en base nécessite d’identifier la date réelle à partir des sources.

## Résultats de validation

Build Next.js, TypeScript web/Worker, 9 tests qualité/partage, 8 tests rédactionnels et 65 tests Worker (dont le transfert API d’un brouillon programmé avec D1 simulé) passent localement. Le test historique `test-editorial-validation.ts` échoue sur la déduplication des images : `getUniqueArticleImages` renvoie déjà les images inchangées sur main ; ce comportement est antérieur à cette branche. Aucun remplacement automatique de la photo réelle d’un article par un visuel générique n’a été ajouté.

La preview Vercel de la PR nécessite une connexion Vercel ; sa protection est conservée. La recette visuelle authentifiée et le cron sur backend isolé restent à effectuer.
