# Pipelines — Bobo News

## Pipeline RSS complet

```txt
Cron
→ RSS fetch
→ D1 rss_items
→ Queue scoring
→ Queue generation
→ Queue publication
```

## Pipeline article manuel

```txt
Admin
→ draft
→ review
→ publish
```

## Pipeline image

```txt
Article
→ entités
→ prompt image
→ génération ou fallback
→ R2
→ article.image_id
```

## Pipeline assistant IA

```txt
Question
→ contexte article
→ articles liés
→ réponse limitée
→ logs
```
