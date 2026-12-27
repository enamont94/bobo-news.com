# Illustrations éditoriales Gemini

Code : `apps/worker/src/media/illustration/`. Supervision : page « Illustrations IA » de l'administration.

## Pourquoi des images hors sujet étaient publiées

| Cause | Exemple réel | Correction |
|---|---|---|
| Un mot isolé du titre était pris pour un nom propre | « Trois associations… » : photo de Trois-Rivières | `resolveEntities` exige une vraie correspondance |
| La photo du lieu cité servait de sujet | Rails abandonnés pour un crime à Pantin | Photo de lieu refusée, sauf photo légendée de l'événement, le même jour |
| Le contrôle visuel était facultatif | En panne ou après deux essais, la photo passait | Contrôle obligatoire ; indisponible = refus |
| Le site remplaçait une image absente ou répétée par une image de rubrique | | Remplacement supprimé (site, publication, scripts) |

## Déroulement et rôles

| Rôle demandé | Module | Travail |
|---|---|---|
| Vérification des faits, direction visuelle | `brief.ts` | Compare l'article aux sources enregistrées, extrait personnes, lieux et thèmes, choisit le sujet visuel |
| Génération | `gemini-client.ts` | API Gemini côté Worker seulement, relances espacées, coupe-circuit, modèle suivant si le premier disparaît |
| Premier essai | `cloudflare-image.ts` | FLUX.2 Klein sur Workers AI, environ 0,03 $ ; Gemini prend les essais suivants, chacun relaie l'autre en cas de panne |
| Images IA par jour | `ai-share.ts` | 3 par jour au plus (`AI_IMAGE_DAILY_MAX`), en dernier recours. Sans ce réglage : 20 % des images du jour (`AI_IMAGE_DAILY_SHARE`). Au-delà, article sans image, repris plus tard |
| Contrôle qualité | `quality.ts` | Note sur 100 par Gemini, sans voir le prompt, puis droit de veto d'un modèle d'un autre éditeur (Mistral) |
| Formats et signature | `render.ts` | Vrai logo, rubrique, mention IA, six formats |
| Coûts et infrastructure | `store.ts`, `ops/queues.ts` | Plafonds réservés avant chaque appel, verrou, files |
| Audit du catalogue | `audit.ts` | Images publiées : hors sujet, trompeuses, doublons, attributions, droits |

Règles :

- Publication à partir de 95/100, trois essais au plus. Un défaut majeur entraîne un refus, quelle que soit la note.
- Le contrôleur liste les défauts visibles, il ne donne pas de note. Le site retire 2 points par défaut mineur et 8 par défaut net ; un défaut grave entraîne un refus immédiat. Deux défauts mineurs passent (96), trois non (94).
- Fait central non confirmé par les sources : le brouillon est isolé (`FACT_CHECK_REQUIRED`) jusqu'à l'approbation d'une personne. Publier et « forcer la publication » sont refusés tant qu'il n'est pas approuvé. Un article déjà en ligne est signalé, pas dépublié ; son image trompeuse est remplacée par le visuel générique.
- Générateur actif : aucune publication automatique sans vérification des faits. Si Gemini est en panne ou son budget épuisé, Mistral (Workers AI) prend le relais ; sinon le brouillon attend (`FACT_CHECK_PENDING`). Dans ce dernier cas, une personne peut forcer la publication, avec son motif enregistré. Sans aucune source, ou après trois réponses illisibles, l'article attend l'approbation d'une personne.
- L'approbation vaut pour le texte approuvé : s'il change, il est vérifié de nouveau.
- Article sans image : illustré avant publication s'il est en brouillon, repéré par l'audit horaire s'il est en ligne.
- Image verrouillée par la rédaction (« Garder cette image » dans l'administration) : jamais remplacée. Toute autre image remplacée sur un article en ligne peut être rétablie.
- Personne réelle ou sujet sensible : illustration conceptuelle, jamais une fausse photo de l'événement.
- Repli, dans l'ordre : photo sous licence contrôlée, puis visuel générique Bobo News, sinon pas de publication automatique.
- Mention sur l'image et dans la légende : « Illustration générée par intelligence artificielle — Bobo News ». Sur les miniatures, trop petites : « Illustration générée par IA ».
- L'original du fournisseur est conservé tel quel dans R2 (`originals/`), avec ses métadonnées, et n'est jamais servi au public.

## Limites connues

- L'audit couvre `article_drafts` (tous les articles en ligne au 25 décembre 2026). Les articles saisis à la main (`articles`) n'y sont pas ; le tableau de bord les compte.
- Pour ces articles saisis à la main, y compris programmés, aucune source n'est enregistrée sous forme de texte : leurs faits ne sont pas vérifiés et la responsabilité reste à la personne qui publie.
- L'audit du catalogue consomme environ 19 000 neurons Workers AI par jour, même sans clé Gemini.
- Sans clé Gemini, les brouillons qui attendaient une photo sont publiés avec le visuel générique (`PHOTO_EDITORIAL_FALLBACK=off` pour revenir à l'attente).

## Réglages

Secret : `npx wrangler secret put GEMINI_API_KEY` (dans `apps/worker`). Sans lui, le système utilise seulement les replis. Attention : ce secret active aussi le repli texte Gemini déjà présent (`GEMINI_MODEL`).

| Variable | Valeur | Effet |
|---|---|---|
| `GEMINI_ILLUSTRATIONS` | `on` | `off` coupe la génération |
| `GEMINI_IMAGE_MODELS`, `GEMINI_VISION_MODELS` | listes | Ordre de préférence |
| `GEMINI_IMAGE_DAILY_USD`, `GEMINI_IMAGE_MONTHLY_USD` | 0,85, 27 | 30 € par mois au plus, lots compris. Plafonds estimés au tarif public, pas la facture |
| `GEMINI_BACKFILL_DAILY_USD` | 0,3 | Part réservée aux anciennes images |
| `PHOTO_EDITORIAL_FALLBACK` | `on` | `off` : l'article attend une photo au lieu du visuel générique |

Fixer aussi une limite de dépense chez Google : les plafonds ci-dessus sont des estimations.

Les images s'arrêtent à 90 % des plafonds du jour et du mois ; le reste est gardé pour la vérification des faits, sans laquelle aucun nouvel article ne paraît. À 0,85 $ par jour, le plafond de 27 $ couvre un mois entier si aucun lot n'est lancé. Les lots de brouillons comptent dans ce plafond mensuel.

## Mesure du 25 décembre 2026

Second contrôleur seul, sur 135 images déjà publiées (9 par rubrique, hors visuels génériques).

| | |
|---|---|
| Réponses exploitables | 132 |
| Signalées hors sujet ou trompeuses | 60 |
| Estimation pondérée selon la taille des rubriques | environ 34 % des photos publiées |
| Fausses alertes, d'après une relecture visuelle unique | 5 sur 60 |

Le contrôleur ne reconnaît pas les visages : c'est l'origine de la plupart des fausses alertes. Chaque remplacement peut être annulé depuis l'administration.

**Non mesuré** : la qualité des images Gemini et la note de 95/100. Aucun appel réel n'a encore été fait, faute de clé. Les tests automatiques utilisent de fausses réponses Gemini.

## Publier un lot de brouillons en attente

Page « Illustrations IA », section « Brouillons en attente ». « Essayer sur 5 articles », puis « Tout publier » (brouillons de moins de 7 jours, 10 $ d'images au plus). Code : `apps/worker/src/ops/backlog.ts`.

- Un article à la fois : sujet sensible, doublon ou source trop ancienne écarté sans dépense, faits, même événement déjà publié ou annonce dépassée, relecture, image, contrôles de publication, mise en ligne.
- Tri des sujets sensibles plus large que celui du flux quotidien (`isDelicate`, puis lecture du texte entier) : dans le doute, l'article reste en brouillon.
- Seuls changent la limite d'âge des sources, le nombre d'articles par jour et le budget d'images, pour ce lot uniquement. Le lot (10 $ au plus) n'entame pas le budget du jour, mais compte dans le plafond du mois.
- Le visuel générique ne suffit pas : sans image validée, l'article reste en brouillon.
- Incident technique : l'article est repris en fin de lot, trois essais au plus, puis il reste en brouillon (« erreur technique »). Trois incidents sans publication entre-temps : pause, reprise au passage horaire ; arrêt après douze pauses.
- « Arrêter » vaut aussi pour l'article en cours.
