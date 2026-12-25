# Moteur photo v5 : photographies journalistiques vérifiées

> Depuis l'arrivée des illustrations Gemini, ce moteur sert de repli (voir `ILLUSTRATIONS-GEMINI.md`).

Règle : **la photographie raconte la même actualité que le titre**. Sinon, l'article attend une
photo (`IMAGE_PENDING`), ou reçoit le visuel générique de marque si `PHOTO_EDITORIAL_FALLBACK` vaut `on`.

## Chaîne

| Étape | Fichier | Rôle |
|---|---|---|
| Analyse | `apps/worker/src/media/photo-engine.ts` (`analyzeArticle`) | Entités du titre puis du texte, adversaires (« A 2-1 B »), compétition, date, nature du sujet, contexte (« Haïti : … »), rétrospective (décès, hommage). La rubrique seule n'est jamais une requête. |
| Entités | `resolveEntities` | Wikipédia (fr) → Wikidata : QID, libellés fr/en/es, nature (P31). |
| Requêtes | `buildQueries` | 1. événement exact (`haswbstatement:P180=` des deux équipes, date, EN/ES/FR). 2. célébration et compétition de l'année. 3. entité, photos récentes. 4. entité sans date (« Photo d'archive (année) »). |
| Sources | `searchCommons`, puis `searchOpenverse` en relais | Wikimedia Commons (métadonnées EXIF, auteur, licence, catégories). Openverse (Flickr et collections libres) seulement si Commons ne donne rien de conforme. |
| Note /100 | `scorePhoto` | Entité 30, événement 25, fraîcheur 20, qualité 10, source 10, cadrage 5. Les droits sont un **prérequis** (`hasReusableLicense`) : licence CC0, PDM, CC BY ou CC BY-SA avec URL creativecommons.org, auteur requis pour BY. NC et ND sont refusées. Rejet sous 75. Rejet aussi des logos, cartes, dessins, images IA, statues et sosies. |
| Contrôle visuel | `photo-retrofit.ts` (`reviewPhoto`, Workers AI) | Obligatoire pour toute photo ; contrôleur indisponible = photo refusée. |
| Stockage | `storeFoundPhoto` | Original brut dans R2 (`articles/<id>/original-<sha>.jpg`), déclinaison signée 1200×675, déduplication par empreinte SHA-256. |
| Traçabilité | table `photo_provenance` (migration 0017) | URL originale, page source, auteur, licence et son URL, statut des droits, date de prise de vue, date de récupération, entités, note détaillée, motif, mention d'archive, requête, transformations. |

Une photo d'un autre jour que l'événement porte **toujours** la mention « Photo d'archive (AAAA) »,
ou « Photo d'illustration » si l'année est inconnue. Elle n'est jamais présentée comme la photo du match.

## IMAGE_PENDING

Quand aucune photo n'atteint 75 avec des droits vérifiés :
- `image_strategy = 'v4-retry'`, `publication_blocked_reason = 'PHOTO_IMAGE_PENDING'` ;
- nouvelle recherche toutes les heures pendant 2 jours (`PHOTO_DUE_WHERE`), sans scan du catalogue ;
- côté Studio, les livraisons sociales passent en `IMAGE_PENDING`. Une photo peut être fournie à la main
  (`POST /api/social/articles/:id/photo`) : contrôle de licence, attestation et journal d'audit.

## Drapeaux et retour arrière

| Variable (wrangler.toml / secrets) | Défaut | Effet |
|---|---|---|
| `PHOTO_ENGINE` | (v5) | `legacy` rétablit les anciens fournisseurs (Wikipédia, Commons texte, Openverse, Pexels, contexte). |
| `PHOTO_EDITORIAL_FALLBACK` | `on` | Visuel générique de marque quand ni illustration ni photo ne convient. `off` : l'article reste en IMAGE_PENDING. |
| `STUDIO_PHOTO_KINDS` | `specific,wikimedia,openverse,generated` | Origines de photo transmises au Studio. |

Pour revenir au code précédent : `git revert` des commits du moteur v5, puis déploiement. La migration 0017
ne fait qu'ajouter une table : aucune donnée existante n'est modifiée.

## Webhook Studio

`studio-webhook.ts` transmet `original` (photo brute non signée : le Studio pose sa propre signature, jamais
deux logos), `author`, `license`, `licenseUrl`, `sourcePage`, `takenAt`, `label` et `score`. Le tout vient de
deux requêtes groupées par lot. Un ancien crédit libre est analysé sans rien inventer.

## Quotas

- Au plus 12 à 14 appels HTTP par article (budget du fetcher). Arrêt dès qu'une photo atteint 85.
- Un 429 interrompt la cascade, le prochain passage reprend.
- Aucune lecture de catalogue complète. Les articles récents passent avant la correction des anciens
  (`PHOTO_DUE_WHERE` : 2 jours).
- Openverse anonyme : 100 requêtes/minute et 1 000/jour, partagés par adresse IP. Une clé gratuite
  (inscription OAuth Openverse) relève ces limites.
