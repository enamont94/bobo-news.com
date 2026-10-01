# Registre des activités de traitement — Bobo News

> **Document interne — Ne pas publier**
>
> Ce registre est établi conformément à l'article 30 du RGPD.
> Il doit être tenu à jour par le responsable du traitement.
>
> Dernière mise à jour : 2026-10-01

---

## Responsable du traitement

| Champ | Valeur |
|-------|--------|
| Organisme | Bobo News — [À COMPLÉTER : forme juridique et raison sociale] |
| Adresse | [À COMPLÉTER : adresse du siège social] |
| Contact | contact@bobo-news.com |
| Référent données personnelles | [À COMPLÉTER : nom et coordonnées] |
| DPO désigné | [À COMPLÉTER : indiquer si un DPO est désigné] |

---

## Traitement 1 — Consultation du site et journalisation technique

| Champ | Détail |
|-------|--------|
| **Finalité** | Fourniture du service éditorial, sécurité et maintien de la disponibilité |
| **Base légale** | Intérêt légitime (fonctionnement du site) et obligation légale (sécurité) |
| **Catégories de personnes** | Visiteurs du site |
| **Catégories de données** | Adresse IP (traitée par l'hébergeur, non stockée en base applicative), pages consultées, user-agent, horodatage |
| **Destinataires** | Vercel Inc. (hébergement), Cloudflare Inc. (infrastructure CDN et DNS) |
| **Transferts hors EEE** | Oui — États-Unis (Vercel, Cloudflare). Garanties : clauses contractuelles types ou Data Privacy Framework, selon les prestataires. [À VÉRIFIER : clauses contractuelles en vigueur] |
| **Durée de conservation** | Journaux d'infrastructure : selon politiques des prestataires. Aucun journal IP conservé en base applicative D1. |
| **Mesures de sécurité** | HTTPS obligatoire, CDN avec protection DDoS, accès admin par secret partagé |

---

## Traitement 2 — Mesure d'audience (analytics)

| Champ | Détail |
|-------|--------|
| **Finalité** | Comprendre la fréquentation du site, les pages les plus consultées, les sources de trafic et les tendances d'usage |
| **Base légale** | Consentement (article 6.1.a du RGPD) |
| **Catégories de personnes** | Visiteurs ayant donné leur consentement |
| **Catégories de données** | Page consultée, catégorie d'article, slug, referrer, paramètres UTM, type d'appareil (approximatif), navigateur (approximatif), pays, région, ville (issus des headers Vercel, non de la géolocalisation GPS), identifiant visiteur pseudonyme (UUID), identifiant de session pseudonyme (UUID) |
| **Données NON collectées** | Nom, email, téléphone, adresse IP persistée, empreinte numérique (fingerprinting), géolocalisation GPS, données de santé, opinions politiques, orientation sexuelle, religion |
| **Destinataires** | Cloudflare Inc. (base de données D1), Vercel Inc. (transit des requêtes) |
| **Transferts hors EEE** | Oui — États-Unis (Cloudflare, Vercel). [À VÉRIFIER : garanties contractuelles] |
| **Durée de conservation** | 13 mois maximum pour les événements bruts (purgés automatiquement), puis agrégation anonyme |
| **Mesures de sécurité** | Consentement vérifié côté client avant envoi, accès admin protégé par secret, identifiants pseudonymes (UUID), pas de corrélation avec une identité réelle |
| **Consentement** | Cookie de consentement en localStorage (`bobo-news-consent-v1`). Cookies de tracking (`bobo_news_visitor_id`, `bobo_news_session_id`) déposés uniquement après consentement. |

---

## Traitement 3 — Mesure des clics partenaires (publicité)

| Champ | Détail |
|-------|--------|
| **Finalité** | Mesurer les impressions et les clics sur les emplacements publicitaires partenaires |
| **Base légale** | Consentement (article 6.1.a du RGPD) |
| **Catégories de personnes** | Visiteurs ayant donné leur consentement pour la catégorie « mesure des clics partenaires » |
| **Catégories de données** | Identifiant de l'emplacement, page, article, URL cible, referrer, UTM, pays/région/ville (headers Vercel), type d'appareil, navigateur, identifiants pseudonymes |
| **Destinataires** | Cloudflare Inc. (D1), Vercel Inc. |
| **Transferts hors EEE** | Oui — États-Unis. [À VÉRIFIER : garanties contractuelles] |
| **Durée de conservation** | 13 mois maximum puis purge automatique |
| **Mesures de sécurité** | Identiques au traitement 2 |

---

## Traitement 4 — Assistant IA de lecture

| Champ | Détail |
|-------|--------|
| **Finalité** | Permettre au lecteur de poser une question et obtenir une réponse synthétique basée exclusivement sur le contenu de l'article consulté |
| **Base légale** | Exécution d'une mesure précontractuelle (fourniture du service à la demande de l'utilisateur) |
| **Catégories de personnes** | Visiteurs utilisant la fonctionnalité « Poser une question » |
| **Catégories de données** | Texte de la question saisi, slug de l'article concerné. Aucune donnée d'identification n'est collectée. |
| **Destinataires** | OpenRouter Inc. (API de génération de texte) |
| **Transferts hors EEE** | Oui — États-Unis (OpenRouter). [À VÉRIFIER : clauses contractuelles] |
| **Durée de conservation** | Pas de stockage persistant côté Bobo News. La question et la réponse ne sont pas enregistrées en base. Politique de conservation d'OpenRouter : [À VÉRIFIER avec le sous-traitant] |
| **Mesures de sécurité** | Limite de 500 caractères par question, timeout de 35 secondes, fonctionnalité désactivable par variable d'environnement, aucune donnée personnelle sollicitée dans le formulaire |

---

## Traitement 5 — Administration du site

| Champ | Détail |
|-------|--------|
| **Finalité** | Gestion des articles, du pipeline éditorial, des emplacements publicitaires et du tableau de bord analytique |
| **Base légale** | Intérêt légitime (administration interne) |
| **Catégories de personnes** | Administrateurs du site |
| **Catégories de données** | Email, nom d'affichage, rôle, date de dernière connexion (table `admin_users` dans D1) |
| **Destinataires** | Cloudflare Inc. (D1) |
| **Transferts hors EEE** | Oui — États-Unis (Cloudflare). [À VÉRIFIER] |
| **Durée de conservation** | Durée de la relation professionnelle, puis suppression |
| **Mesures de sécurité** | Accès protégé par ADMIN_SECRET (Bearer token), pas de session frontend |

---

## Traitement 6 — Pipeline éditorial automatisé

| Champ | Détail |
|-------|--------|
| **Finalité** | Ingestion automatique de flux RSS, regroupement thématique, génération de brouillons d'articles par IA, recherche et gestion des images |
| **Base légale** | Intérêt légitime (activité éditoriale) |
| **Catégories de personnes** | Aucune personne physique directement concernée (données éditoriales issues de sources publiques) |
| **Catégories de données** | Titres, URLs, descriptions et dates de publication de contenus RSS publics. Textes d'articles générés. Métadonnées d'images. |
| **Destinataires** | OpenRouter Inc. (génération de texte), Cloudflare (D1, R2, Images, Queues), Apify (recherche d'images de secours), Bright Data (proxy scraping) |
| **Transferts hors EEE** | Oui — États-Unis (tous les prestataires). [À VÉRIFIER : contrats de sous-traitance art. 28 RGPD] |
| **Durée de conservation** | Articles publiés : durée de vie éditoriale. Données brutes (raw_items) : non purgées automatiquement. [RECOMMANDATION : ajouter une purge automatique des raw_items de plus de 6 mois] |
| **Mesures de sécurité** | Validation de qualité avant publication, filtrage des domaines d'images autorisés, vérification du contenu minimum |

---

## Sous-traitants

| Prestataire | Service | Siège | Garanties RGPD |
|-------------|---------|-------|----------------|
| Vercel Inc. | Hébergement web (Next.js) | États-Unis | [À VÉRIFIER : DPA Vercel, clauses contractuelles types] |
| Cloudflare Inc. | Infrastructure (Workers, D1, R2, Images, CDN) | États-Unis | [À VÉRIFIER : DPA Cloudflare, clauses contractuelles types] |
| OpenRouter Inc. | Génération de texte IA | États-Unis | [À VÉRIFIER : conditions de sous-traitance, conservation des données] |
| Apify Technologies s.r.o. | Recherche d'images | République tchèque (EEE) | [À VÉRIFIER : conditions de sous-traitance] |
| Bright Data Ltd. | Proxy scraping | Israël | [À VÉRIFIER : décision d'adéquation et/ou clauses contractuelles] |

---

## Éléments nécessitant une validation humaine

> [!IMPORTANT]
> Les éléments suivants ne peuvent pas être vérifiés dans le code et nécessitent une action du responsable du traitement :

1. **Forme juridique et identité de l'éditeur** — Nécessaire pour les mentions légales
2. **Contrats de sous-traitance (art. 28 RGPD)** avec Vercel, Cloudflare, OpenRouter, Apify, Bright Data
3. **Garanties de transfert international** — Vérifier la base juridique pour chaque transfert vers les États-Unis
4. **Désignation d'un DPO** — Évaluer si la désignation est obligatoire au regard des traitements effectués
5. **Analyse d'impact (AIPD)** — Évaluer si une AIPD est nécessaire au regard de l'échelle du traitement
6. **Politique de conservation d'OpenRouter** — Vérifier si/combien de temps OpenRouter conserve les requêtes
7. **Politique de conservation Vercel/Cloudflare** — Vérifier les durées de conservation des logs d'infrastructure
