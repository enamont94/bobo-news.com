# Security — Bobo News

## Objectifs

Protéger l’admin, l’API, les automatisations, les médias et les coûts IA.

## Authentification

- Admin protégé.
- Session sécurisée.
- Cookies httpOnly.
- Rôles futurs : super_admin, editor, reviewer.

## API

- Auth obligatoire pour endpoints admin.
- Secret interne pour workers.
- Rate limiting sur endpoints publics sensibles.
- Validation stricte des entrées.

## IA

- Limiter les requêtes.
- Ne jamais exposer les prompts internes.
- Journaliser les coûts et erreurs.
- Refuser les questions hors contexte dans l’assistant article.

## Contenu

- Éviter injection HTML.
- Sanitizer l’éditeur.
- Contrôler les médias uploadés.
