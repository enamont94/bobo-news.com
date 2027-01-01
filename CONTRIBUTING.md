# Contribuer

Créer une branche depuis main. Séparer configuration, code et tests. Suivre les commandes du README et consigner les vérifications non exécutées. Utiliser des jeux de données fictifs et des adaptateurs simulés.

Avant la revue, exécuter `git diff --check` et `node scripts/check-config.mjs`. Si Gitleaks est disponible, contrôler les changements avec `gitleaks git --pre-commit --staged --redact=100`. Ne pas inclure les sorties brutes dans la demande de fusion. Vérifier les effets des workflows avant fusion.
