# Architecture et flux

```mermaid
flowchart TD
  Site[Site Next.js] --> API[Worker articles]
  Mobile[SwiftUI] --> API
  Studio[Studio] -->|Lecture| Site
  Studio --> Ops[Worker Studio]
  Ops --> Social[Réseaux sociaux]
  API --> Stockage[D1 et R2 du site]
  Ops --> Donnees[D1 et R2 du Studio]
```

Les planifications de Wrangler passent par le Worker. Les files dissocient ingestion, génération, validation, publication, médias et réseaux. D1 porte les données structurées, R2 les médias. L’existence d’une liaison ne prouve pas qu’elle reçoit du trafic.

```mermaid
flowchart TD
  Sources --> Ingestion --> Generation[Génération]
  Generation --> Validation
  Validation -->|Accepté| Publication
  Validation -->|À revoir| Redaction[Rédaction]
  Publication --> D1
  Publication --> Medias[Médias R2]
  D1 --> API
```

Les routes GET /articles, /articles/search, /articles/:slug et /articles/slug/:slug sont déclarées dans apps/worker/src/index.ts. Conserver les deux chemins de détail. Vérifier les alias dans apps/web/src/proxy.ts et les données structurées dans apps/web/src/lib/article-seo.ts.

## Exploitation et retour arrière

Vercel construit le site. Le workflow deploy-worker.yml cible le Worker sur les changements correspondants de main. Vérifier les migrations et les files avant fusion.

Relever le SHA, la version déployée et les paramètres nécessaires sans exporter de secrets. Avant un changement de données, vérifier une restauration sur une copie isolée. En cas de régression, interrompre la promotion, préparer un revert sur branche puis vérifier les contrats. Une restauration de code ne restaure ni les données ni les messages déjà envoyés. Ne jamais rejouer une publication sans vérification distante.
