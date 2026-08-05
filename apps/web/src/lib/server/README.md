# Serper Images pipeline

Le pipeline est organisé en modules :

- `image-search-query.ts` : requête courte et normalisée ;
- `google-images-scraper.ts` : recherche Playwright et téléchargement local des images ;
- `image-provider.ts` : contrat provider extensible sans modifier le service ;
- `image-search-service.ts` : cache, filtrage, scoring et déduplication ;
- `image-search-middleware.ts` : validation des entrées de la route backend ;
- `image-search-validation.ts` : HTTPS, SSRF, MIME, taille, timeout et SHA-256 ;
- `image-search-cache.ts` : repository mémoire avec TTL de 24 heures ;
- `image-search.types.ts` : contrat interne indépendant de Serper ;
- `image-search.ts` : façade de compatibilité pour les routes existantes.

Les images restent `rightsStatus: pending_review`. La validation technique d’une URL
ne constitue pas une autorisation juridique. Le téléchargement définitif doit être
déclenché uniquement après validation éditoriale.

Variables serveur :

```env
SERPER_API_KEY=replace_with_real_key
IMAGE_SEARCH_ENABLED=true
SERPER_TIMEOUT_MS=8000
```

La cache mémoire est adaptée à un seul processus. En production multi-instance,
remplacer `MemoryImageSearchCache` par un repository Redis ou une table persistante
implémentant `ImageSearchCache`; le service et le provider restent inchangés.
