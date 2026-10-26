# Bobo News

Bobo News est un media generaliste avec un front Next.js et un Worker Cloudflare versionne pour l'API publique et les automatisations.

## Worker API

URL Worker :

```txt
https://bobonews-automation.nessimrami123.workers.dev
```

Routes publiques utilisees par le front :

- `GET /articles`
- `GET /articles/:slug`
- `GET /articles?category=...`

Routes internes d'automatisation :

- `POST /ingest`
- `POST /cluster`
- `POST /draft`
- `POST /publish`

Routes trafic et publicité :

- `POST /analytics/event` (protégée, appelée par `/api/analytics/event` du front) : pages vues,
  battements « en direct » (`heartbeat`), impressions et clics publicitaires (ces deux derniers
  sont rangés dans `ad_events`).
- `GET /analytics/summary?range=1d|2d|7d|30d` (protégée) : agrégats + courbe `timeline`.
- `GET /analytics/realtime` (protégée) : visiteurs actifs sur 5 min, pages vues minute par minute
  sur 30 min, pages ouvertes, dernières visites, pays et sources.
- `GET /ads` (publique) : emplacements publicitaires configurés (table `ad_slots`).
- `PUT /ads/:slot` et `POST /ads/:slot/media` (protégées) : enregistrement d'un emplacement et
  envoi de son visuel dans R2 (`MEDIA_BUCKET`, préfixe `ads/`).

Les routes internes ne doivent jamais etre appelees depuis le front public. Elles sont protegees par le secret Cloudflare `ADMIN_SECRET` et necessitent :

```txt
Authorization: Bearer <ADMIN_SECRET>
```

Secrets Cloudflare requis, hors Git :

- `ADMIN_SECRET`
- `OPENROUTER_API_KEY`

Variable Cloudflare requise :

- `OPENROUTER_MODEL`

## Commandes

L'admin Next.js (`/admin` et `/api/admin`) se déverrouille avec le **seul mot de passe**
`ADMIN_PASSWORD`, sur la page `/admin-login` (session signée de 7 jours, cookie HttpOnly ;
changer le mot de passe déconnecte toutes les sessions). L'administration n'est jamais
indexée (robots.txt, balise `noindex` et en-tête `X-Robots-Tag`). Ce mot de passe est distinct
de `ADMIN_SECRET`, qui reste réservé aux appels serveur vers le Worker. Sans
`ADMIN_PASSWORD`, l'admin répond `503` et n'expose pas les opérations d'écriture.

Après validation, déployer le Worker avant le front : le front utilise les nouvelles
routes `/articles/search`, `/articles/admin/stats` et la réponse allégée
`/articles?summary=1`. Configurer `ADMIN_PASSWORD` dans Vercel avant le déploiement
du front, puis vérifier le certificat et la redirection de `www.bobo-news.com`.

Front :

```bash
npm run lint
npm run build
```

Worker :

```bash
npm --prefix apps/worker run typecheck
npm --prefix apps/worker run deploy
```

## Pipeline éditorial

- Deux tâches planifiées Cloudflare : `:05` collecte RSS et regroupement, `:35` rédaction,
  relecture et publication d'**un article par heure** (24 par jour), dans la rubrique la moins
  servie du jour ; à égalité, rotation horaire entre les 7 rubriques pour rester équilibré. Les séparer évite l'erreur « Too many subrequests » qui bloquait
  les appels au LLM après la collecte.
- **Moteur IA gratuit, sans crédit à acheter** : Cloudflare Workers AI (liaison `AI` du Worker),
  inclus dans le compte Cloudflare : 10 000 « neurones » par jour, remis à zéro à 00:00 UTC.
  Rédaction `WORKERS_AI_MODEL` (Mistral Small 3.1 24B), relecture `WORKERS_AI_REVIEW_MODEL`
  (Llama 4 Scout, un autre modèle pour un regard indépendant), assistant de lecture : Mistral.
  Chaque appel est décompté (table `workers_ai_usage`) : un article coûte environ 300 à 400
  neurones, soit 24 articles par jour dans l'allocation. L'assistant ne consomme que ce qui reste
  après la réserve des articles à venir dans la journée, et ses réponses aux questions fréquentes
  sont gardées 7 jours (`article_answer_cache`). Allocation épuisée → la rédaction s'arrête
  proprement et reprend le lendemain, rien n'est publié sans relecture.
- OpenRouter et Serper sont **facultatifs** : utilisés seulement si `OPENROUTER_API_KEY` /
  `SERPER_API_KEY` existent, en second recours. Sans eux, tout fonctionne.
- Quota gratuit D1 (5 millions de lignes lues par jour) : index créés automatiquement au
  démarrage des tâches planifiées (`ensurePerformanceIndexes`), liste publique gardée 60 s,
  requêtes bornées aux éléments récents. Classement des requêtes coûteuses :
  workflow « D1 - requêtes les plus coûteuses ».
- Suivi : `GET /admin/ai/status` (consommation du jour et des 7 jours, derniers appels),
  `POST /admin/ai/test` (appel réel sur chaque niveau).
- Relecture : un second LLM (`OPENROUTER_REVIEW_MODEL`, sinon le modèle de secours) contrôle
  chaque article avant publication automatique : cohérence temporelle par rapport à la date du
  jour et aux dates des sources, fidélité aux sources, catégorie, cohérence titre/texte. Un
  problème bloquant → statut `review_rejected` (non publié) ; relecteur indisponible → la
  publication est différée, jamais forcée. Résultats dans `article_drafts.review_*`.
- Un cluster dont la génération a échoué 3 fois ou dont l'article a été refusé n'est plus retenté.
- Sources : aucun autre média (« confrère ») n'est cité, ni dans le texte (consigne au rédacteur,
  contrôle bloquant du relecteur) ni dans le bloc « Sources » du site (`apps/web/src/lib/source-policy.ts`).
- Images, toutes gratuites : Google (Custom Search, 100 requêtes/jour, dont 26 réservées aux
  nouveaux articles ; Serper seulement s'il a du crédit), puis la photo du flux RSS et de la page
  source, puis la photo principale de la page Wikipedia des personnes, lieux et institutions cités,
  puis Wikimedia Commons (auteur et licence en crédit). Sans photo pertinente, l'article attend.
- Diagnostic en lecture seule : workflow GitHub « Diagnostic production ».

## Trafic en temps réel

- Page admin : `/admin/traffic`. Le bloc « En direct » se rafraîchit toutes les 10 s, les
  agrégats de période toutes les 60 s.
- Collecte : `PageViewTracker` (layout public) envoie une page vue à chaque navigation et un
  battement par minute tant que l'onglet est visible.
- Cookies : rien n'est envoyé sans consentement « mesure d'audience » (bannière cookies).
  Après accord, `bobo_news_visitor_id` (13 mois) et `bobo_news_session_id` (30 min glissantes,
  prolongé à chaque événement) sont posés en first-party. Les robots sont ignorés.
- Prérequis : `ADMIN_SECRET` doit être défini dans Vercel (le front relaie les événements au
  Worker avec ce secret), sinon aucun événement n'est enregistré.

## Publicité

- Emplacements : `homepage_top`, `homepage_middle`, `homepage_sidebar`, `category_sidebar`,
  `article_top`, `article_middle`, `article_bottom`.
- Pilotage : `/admin/ads` (enregistrement côté Worker, diffusion immédiate). Un emplacement actif
  exige un visuel et un lien HTTPS.
- Un emplacement libre affiche l'encart « Votre marque ici » qui renvoie vers la page annonceurs
  `/publicite` (sauf `article_top`, masqué tant qu'il n'est pas vendu).

## Mise en production de cette version

1. `npm --prefix apps/worker run deploy` (nouvelles routes et table `ad_slots`, créée
   automatiquement ; migration de référence : `apps/worker/migrations/0014_ad_slots_and_realtime.sql`).
2. Vérifier `ADMIN_SECRET` et `ADMIN_PASSWORD` dans Vercel, puis déployer le front.

## Podcasts

- Page `/podcasts` (lien dans la navigation et dans le hero de l'accueil) : un carrousel de
  lecteurs vidéo par créateur — Actu Clap, Long Format, Bobo Prod, Objectif Planète Propre.
- Configuration : `apps/web/src/data/podcast-shows.ts` (émissions) et
  `apps/web/src/data/podcast-channels.json` (chaînes YouTube archivées).
- Archive complète des vidéos : workflow GitHub « Synchronisation podcasts YouTube » (chaque jour,
  yt-dlp, sans clé d'API) qui met à jour `podcasts.generated.json`. Les nouveautés arrivent aussi
  en direct via le flux RSS YouTube (rafraîchi toutes les heures).
- Lecteur `youtube-nocookie` chargé uniquement au clic (vitesse et vie privée).

## Bandeau et publicité

- Bandeau « Flash info » du jour en haut de toutes les pages + « BOBO NEWS — vos informations 7/7 · 24/24 ».
- Une section publicitaire par page : création de l'annonceur partenaire Bobo Prod
  (`apps/web/src/components/ads/bobo-prod-sponsor.tsx`). Les emplacements vendus depuis
  `/admin/ads` s'affichent en plus quand ils sont actifs.


## Espace rédacteur, mesure d'audience et partenaire (octobre 2026)

- **Connexion unique** `/admin-login` : choix « Propriétaire du site » (mot de passe
  administrateur) ou « Rédacteur » (e-mail + mot de passe). Les comptes rédacteurs sont
  créés et désactivés par le propriétaire dans **Admin → Rédaction** (mots de passe
  hachés PBKDF2 dans D1, session rédacteur signée, 12 h).
- **Espace rédacteur** `/redaction` : articles du rédacteur et leur statut, éditeur avec
  enregistrement automatique, mise en forme (intertitres, gras, listes, citations, liens),
  aperçu, photo principale (glisser-déposer, 12 Mo), vidéo YouTube/Vimeo ou fichier
  (MP4/WebM/MOV, 95 Mo, envoi direct au Worker par jeton signé), vérifications avant
  envoi (5 000 caractères, chapô, photo et crédit). Le propriétaire publie, demande des
  modifications (avec message) ou refuse ; l'article publié est signé du rédacteur.
- **Mesure d'audience** : comptage anonyme sans cookie par défaut (identifiant éphémère
  calculé côté serveur, renouvelé chaque jour), cookies visiteur/session seulement après
  consentement. Le tableau de bord affiche en direct les personnes présentes, pages vues
  et visiteurs du jour, impressions, clics et cliqueurs publicitaires (rafraîchi toutes
  les 10 s). Les statistiques du Worker sont réservées à l'administration.
- **Partenaire Bobo Prod** : encart au milieu de chaque article et création en pied de
  page ; impressions comptées quand l'encart est vu, clics comptés puis redirigés vers
  bobo-prod.com (`/api/ads/partner`, UTM par emplacement).

## Écriture journalistique, charte bleu/blanc et réseaux sociaux (octobre 2026)

- **Affichage des articles** (`apps/web/src/lib/editorial-text.ts`), appliqué à tous les articles :
  intertitres scolaires retirés (Introduction, Conclusion, Contexte, Les faits marquants, En résumé…),
  encadrés « À retenir » supprimés, tournures automatiques retirées en début de phrase, paragraphes
  trop longs découpés, chapô non répété. Le corps rédigé par le Worker fait foi (plus de
  reconstruction « introduction + points clés + sections + points clés »). Tests :
  `npm run test:editorial-text` (web) et `npm test` (worker).
- **Rédaction automatique** : prompt de journaliste (titre, chapô, attaque, intertitres propres au
  sujet, chute sans « Conclusion », sources attribuées, citations jamais inventées), rendu sans
  intertitre générique, paragraphes conservés. Le relecteur bloque toute attribution ou citation
  absente des sources.
- **Sources** : chaque article affiche ses sources (médias et institutions d'origine) avec lien.
- **Charte** : rubrique Podcast claire (fond blanc/bleu très clair, cartes blanches, accents bleus),
  pied de page bleu marine, boutons et éléments actifs en bleu (`--bn-*` dans `globals.css`).
- **Réseaux sociaux** : comptes officiels via `NEXT_PUBLIC_FACEBOOK_URL`, `_INSTAGRAM_URL`,
  `_TIKTOK_URL`, `_LINKEDIN_URL`, `_X_URL`, `_YOUTUBE_URL` (rien n'est affiché sans variable, ni
  pour une adresse d'un autre domaine). Partage Facebook, X, LinkedIn, WhatsApp, copie du lien et
  partage natif, liens marqués `utm_source`. Flux `/rss.xml` pour la publication automatique.
  Visuels `/partage/image?format=square|story`. Page admin **Diffusion** : textes prêts à publier
  par réseau et visuels.
