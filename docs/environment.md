# Configuration

Les environnements local, test, prévisualisation et production doivent utiliser des comptes et des stockages distincts. Aucun staging déduit. Les exemples sont des gabarits, les options commentées restent absentes. Une valeur vide peut désactiver un repli. Utiliser des données fictives en test. Ne jamais copier les secrets de production dans une prévisualisation.

Copier le gabarit racine dans `apps/web/.env.local` et celui du Worker dans `apps/worker/.dev.vars`. Le service articles lit BOBONEWS_API_URL, puis NEXT_PUBLIC_BOBONEWS_API_URL, puis VITE_BOBONEWS_API_URL. Les trois ont des lecteurs. La dernière reste un alias de compatibilité. Ne jamais mettre de jeton dans ces URL. Reconstruire le site après changement de variable NEXT_PUBLIC. Les variables de Wrangler ne doivent contenir que des paramètres non sensibles. Vérifier les origines des services facultatifs avant de les activer localement.

## Inventaire statique

Les lectures directes sont repérées par fichier. Une liaison Cloudflare se configure dans Wrangler, jamais comme une valeur texte. Les accès dynamiques et les valeurs effectives des consoles restent à vérifier. « Interne » indique le stockage prudent par défaut.

| Variable | Description | Service | Phase | Besoin | Portée | Référence | Stockage | Défaut | Statut |
|---|---|---|---|---|---|---|---|---|---|
| ADMIN_PASSWORD | Connexion administrateur | Web | exécution | requis pour la fonction | interne | apps/web/scripts/test-responsive.mjs | apps/web/.env.local ou Vercel | non établi | KEEP |
| ADMIN_SECRET | Authentification interservices | Outils | exécution | requis pour la fonction | interne | apps/web/src/app/api/admin/editorial/generate-missing/route.ts | Processus local | non établi | KEEP |
| ADMIN_SECRET | Authentification interservices | Web | exécution | requis pour la fonction | interne | apps/web/src/app/api/admin/editorial/generate-missing/route.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| ADMIN_SECRET | Authentification interservices | Worker | exécution | requis pour la fonction | interne | apps/worker/src/article-seo.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| ADMIN_USER | admin user | À vérifier | exécution | à confirmer | interne | lecture non trouvée | À confirmer | non établi | INVESTIGATE |
| ADVERTISE_EMAIL_TO | advertise email to | Worker | exécution | conditionnel | interne | apps/worker/src/advertise-request.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| AGENT_TEST_URL | agent test url | Web | exécution | conditionnel | interne | apps/web/scripts/test-agent-readiness.mjs | apps/web/.env.local ou Vercel | non établi | KEEP |
| AI | ai | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| AI_DAILY_USD | ai daily usd | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| AI_ILLUSTRATION | ai illustration | Worker | exécution | conditionnel | interne | apps/worker/src/media/ai-illustration.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| AI_IMAGE_DAILY_MAX | ai image daily max | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/ai-share.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| AI_IMAGE_DAILY_SHARE | ai image daily share | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/ai-share.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| AI_MONTHLY_USD | ai monthly usd | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| AI_USD_PER_1000 | ai usd per 1000 | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| ALERT_EMAIL_ESCALATION | alert email escalation | Worker | exécution | conditionnel | interne | apps/worker/src/supervisor.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| ALERT_EMAIL_FROM | alert email from | Worker | exécution | conditionnel | interne | apps/worker/src/advertise-request.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| ALERT_EMAIL_TO | alert email to | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| APIFY_ACTOR_ID | apify actor id | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| APIFY_API | apify api | Worker | exécution | conditionnel | interne | apps/worker/src/instagram-reels.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| APIFY_API_2 | apify api 2 | Worker | exécution | conditionnel | interne | apps/worker/src/instagram-reels.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| ARTICLES | articles | Actions | CI | conditionnel | interne | .github/scripts/audit-site.mjs | GitHub Actions | non établi | KEEP |
| ARTICLE_ASSISTANT_OPENROUTER_MODEL | article assistant openrouter model | À vérifier | exécution | à confirmer | interne | lecture non trouvée | À confirmer | non établi | INVESTIGATE |
| BASE_URL | base url | Web | exécution | conditionnel | interne | apps/web/scripts/test-responsive.mjs | apps/web/.env.local ou Vercel | non établi | KEEP |
| BOBONEWS_API_URL | Origine du serveur | Outils | exécution | conditionnel | interne | apps/web/src/app/api/advertise-request/route.ts | Processus local | non établi | KEEP |
| BOBONEWS_API_URL | Origine du serveur | Web | exécution | conditionnel | interne | apps/web/src/app/api/advertise-request/route.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| BOBO_NEWS_WORKER_URL | bobo news worker url | Outils | exécution | conditionnel | interne | scripts/audit-images.ts | Processus local | non établi | KEEP |
| BRIGHT_DATA_API_KEY | bright data api key | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| BRIGHT_DATA_ENDPOINT | bright data endpoint | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| BRIGHT_DATA_ZONE | bright data zone | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| CHROMIUM_PATH | chromium path | Web | exécution | conditionnel | interne | apps/web/scripts/test-responsive.mjs | apps/web/.env.local ou Vercel | non établi | KEEP |
| CLOUDFLARE_ACCOUNT_ID | cloudflare account id | Actions | CI | conditionnel | interne | .github/workflows/catalogue-maintenance.yml | GitHub Actions | non établi | KEEP |
| CLOUDFLARE_ACCOUNT_ID | cloudflare account id | Outils | exécution | conditionnel | interne | .github/workflows/catalogue-maintenance.yml | Processus local | non établi | KEEP |
| CLOUDFLARE_API_TOKEN | cloudflare api token | Actions | CI | conditionnel | interne | .github/workflows/catalogue-maintenance.yml | GitHub Actions | non établi | KEEP |
| CLOUDFLARE_API_TOKEN | cloudflare api token | Outils | exécution | conditionnel | interne | .github/workflows/catalogue-maintenance.yml | Processus local | non établi | KEEP |
| CLOUDFLARE_ILLUSTRATIONS | cloudflare illustrations | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/cloudflare-image.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| D1_EDITORIAL_ROWS | d1 editorial rows | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| DATABASE_ID | database id | Actions | CI | conditionnel | interne | .github/workflows/catalogue-maintenance.yml | GitHub Actions | non établi | KEEP |
| DATABASE_ID | database id | Outils | exécution | conditionnel | interne | .github/workflows/catalogue-maintenance.yml | Processus local | non établi | KEEP |
| DB | db | Worker | exécution | conditionnel | interne | apps/worker/src/advertise-request.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| ENABLE_ARTICLE_ASSISTANT | enable article assistant | Web | exécution | conditionnel | interne | apps/web/src/lib/feature-flags.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| GEMINI_API_KEY | gemini api key | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GEMINI_BACKFILL_DAILY_USD | gemini backfill daily usd | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/config.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GEMINI_BATCH_CAP | gemini batch cap | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/cloudflare-image.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GEMINI_DAILY_CALLS | gemini daily calls | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GEMINI_ILLUSTRATIONS | gemini illustrations | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/config.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GEMINI_IMAGE_DAILY_USD | gemini image daily usd | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/config.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GEMINI_IMAGE_MODELS | gemini image models | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/config.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GEMINI_IMAGE_MONTHLY_USD | gemini image monthly usd | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/config.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GEMINI_MODEL | gemini model | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GEMINI_VISION_MODELS | gemini vision models | Worker | exécution | conditionnel | interne | apps/worker/src/media/illustration/config.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GITHUB_TOKEN | github token | Actions | CI | conditionnel | interne | .github/workflows/mission-control-metrics.yml | GitHub Actions | non établi | KEEP |
| GOOGLE_CSE_API_KEY | google cse api key | Web | exécution | conditionnel | interne | apps/web/src/lib/server/google-images-scraper.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| GOOGLE_CSE_CX | google cse cx | Web | exécution | conditionnel | interne | apps/web/src/lib/server/google-images-scraper.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| GOOGLE_IMAGES_TIMEOUT_MS | google images timeout ms | Web | exécution | conditionnel | interne | apps/web/src/lib/server/google-images-scraper.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| GOOGLE_IMAGE_SEARCH_API_KEY | google image search api key | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| GOOGLE_IMAGE_SEARCH_CX | google image search cx | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| IMAGES | images | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| IMAGE_MAX_SIZE_MB | image max size mb | À vérifier | exécution | à confirmer | interne | lecture non trouvée | À confirmer | non établi | INVESTIGATE |
| IMAGE_SCRAPER_SECRET | image scraper secret | Web | exécution | conditionnel | interne | apps/web/src/app/api/internal/image-search/route.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| IMAGE_SCRAPER_SECRET | image scraper secret | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| IMAGE_SCRAPER_URL | image scraper url | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| IMAGE_SEARCH_CACHE_TTL_SECONDS | image search cache ttl seconds | À vérifier | exécution | à confirmer | interne | lecture non trouvée | À confirmer | non établi | INVESTIGATE |
| IMAGE_SEARCH_DAILY_LIMIT | image search daily limit | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| IMAGE_SEARCH_ENABLED | image search enabled | Web | exécution | conditionnel | interne | apps/web/src/lib/news/serper-news-search.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| IMAGE_SEARCH_ENABLED | image search enabled | Worker | exécution | conditionnel | interne | apps/web/src/lib/news/serper-news-search.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| IMAGE_SEARCH_TOTAL_LIMIT | image search total limit | Worker | exécution | à confirmer | interne | lecture non trouvée | apps/worker/.dev.vars ou Cloudflare | non établi | INVESTIGATE |
| IMAGE_SOURCE_MODE | image source mode | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| IMAGE_VALIDATION_TIMEOUT_MS | image validation timeout ms | À vérifier | exécution | à confirmer | interne | lecture non trouvée | À confirmer | non établi | INVESTIGATE |
| INSTAGRAM_ACCESS_TOKEN | instagram access token | Worker | exécution | conditionnel | interne | apps/worker/src/instagram-reels.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| INSTAGRAM_USER_ID | instagram user id | Worker | exécution | conditionnel | interne | apps/worker/src/instagram-reels.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| MEDIA_BUCKET | media bucket | Worker | exécution | conditionnel | interne | apps/worker/src/cache/public-cache.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| MEDIA_PUBLIC_URL | media public url | Worker | exécution | conditionnel | interne | apps/worker/src/article-seo.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| NEWS_QUEUE | news queue | Worker | exécution | conditionnel | interne | apps/worker/src/media/photo-branding.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| NEXT_PUBLIC_BLUESKY_URL | next public bluesky url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_BOBONEWS_API_URL | Origine publique de lecture | Web | build | conditionnel | publique | apps/web/src/app/api/admin/editorial/openrouter-diagnostic/route.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_ENABLE_ARTICLE_ASSISTANT | next public enable article assistant | Web | build | conditionnel | publique | apps/web/src/lib/feature-flags.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_FACEBOOK_URL | next public facebook url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_INSTAGRAM_URL | next public instagram url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_LINKEDIN_URL | next public linkedin url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_TELEGRAM_URL | next public telegram url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_THREADS_URL | next public threads url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_TIKTOK_URL | next public tiktok url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_WHATSAPP_URL | next public whatsapp url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_X_URL | next public x url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NEXT_PUBLIC_YOUTUBE_URL | next public youtube url | Web | build | conditionnel | publique | apps/web/src/lib/social.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| NODE_ENV | node env | Web | exécution | conditionnel | interne | apps/web/src/services/articles.service.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| OPENROUTER_API_KEY | openrouter api key | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| OPENROUTER_DAILY_CALLS | openrouter daily calls | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| OPENROUTER_FALLBACK_MODEL | openrouter fallback model | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| OPENROUTER_MODEL | openrouter model | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| OPENROUTER_REVIEW_MODEL | openrouter review model | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| PEXELS_API_KEY | pexels api key | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| PHOTO_EDITORIAL_FALLBACK | photo editorial fallback | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| PHOTO_ENGINE | photo engine | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| PUBLIC_SITE_URL | public site url | Worker | exécution | requis pour la fonction | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| Q_DEAD_LETTER | q dead letter | Worker | exécution | conditionnel | interne | apps/worker/src/ops/queues.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| Q_GENERATION | q generation | Worker | exécution | conditionnel | interne | apps/worker/src/ops/queues.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| Q_INGESTION | q ingestion | Worker | exécution | conditionnel | interne | apps/worker/src/ops/queues.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| Q_MEDIA | q media | Worker | exécution | conditionnel | interne | apps/worker/src/ops/queues.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| Q_PUBLICATION | q publication | Worker | exécution | conditionnel | interne | apps/worker/src/ops/queues.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| Q_SOCIAL | q social | Worker | exécution | conditionnel | interne | apps/worker/src/ops/queues.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| Q_VALIDATION | q validation | Worker | exécution | conditionnel | interne | apps/worker/src/ops/queues.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| RESEND_API_KEY | resend api key | Worker | exécution | conditionnel | interne | apps/worker/src/advertise-request.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| SERPER_API_KEY | serper api key | Web | exécution | conditionnel | interne | apps/web/scripts/test-serper.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| SERPER_API_KEY | serper api key | Worker | exécution | conditionnel | interne | apps/worker/src/media/article-image-pipeline.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| SITE | site | Actions | CI | conditionnel | interne | .github/scripts/audit-site.mjs | GitHub Actions | non établi | KEEP |
| SITE_URL | site url | Outils | exécution | conditionnel | interne | scripts/browse-check.mjs | Processus local | non établi | KEEP |
| STUDIO_INSTAGRAM_REELS_URL | studio instagram reels url | Worker | exécution | conditionnel | interne | apps/worker/src/instagram-reels.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| STUDIO_PHOTO_KINDS | studio photo kinds | Worker | exécution | conditionnel | interne | apps/worker/src/studio-webhook.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| STUDIO_WEBHOOK_SECRET | studio webhook secret | Worker | exécution | conditionnel | interne | apps/worker/src/studio-webhook.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| STUDIO_WEBHOOK_URL | studio webhook url | Worker | exécution | conditionnel | interne | apps/worker/src/studio-webhook.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| TEST_BASE_URL | test base url | Web | exécution | conditionnel | interne | apps/web/scripts/test-public-routes.mjs | apps/web/.env.local ou Vercel | non établi | KEEP |
| UNSPLASH_ACCESS_KEY | unsplash access key | À vérifier | exécution | à confirmer | interne | lecture non trouvée | À confirmer | non établi | INVESTIGATE |
| VITE_BOBONEWS_API_URL | Compatibilité historique | Web | exécution | conditionnel | publique | apps/web/src/app/api/admin/seed-articles/route.ts | apps/web/.env.local ou Vercel | non établi | KEEP |
| WORKERS_AI_DAILY_NEURONS | workers ai daily neurons | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| WORKERS_AI_MODEL | workers ai model | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
| WORKERS_AI_REVIEW_MODEL | workers ai review model | Worker | exécution | conditionnel | interne | apps/worker/src/index.ts | apps/worker/.dev.vars ou Cloudflare | non établi | KEEP |
