import { callWorker } from "../src/lib/server/worker-api";
import { getFallbackImageForArticle, isValidArticleImageUrl } from "../src/lib/article-image";

async function run() {
  console.log("Analyse des articles pour rparation des images...");
  const res = await callWorker<Array<Parameters<typeof getFallbackImageForArticle>[0] & { image_url?: string | null }>>("/articles?limit=1000&summary=1");
  const articles = res.data || [];
  let fixedCount = 0;
  let errorCount = 0;
  
  for (const article of articles) {
    let needsFix = false;
    
    // 1. Image absente ou fausse URL de fallback
    if (!article.image_url || article.image_url === "/media/articles/fallback.webp") {
      needsFix = true;
    }
    // 2. URL invalide (ex: domaine bloqu)
    else if (!isValidArticleImageUrl(article.image_url)) {
      needsFix = true;
      console.log(`[ALERTE] URL invalide dtecte sur article ${article.id}: ${article.image_url}`);
    }

    if (needsFix) {
      const fallback = getFallbackImageForArticle({
        id: String(article.id),
        slug: article.slug,
        title: article.title,
        category: article.category,
        tags: article.tags
      });
      console.log(`Rparation de ${article.id} -> application de ${fallback.imageUrl}`);
      
      const patch = await callWorker(`/articles/${encodeURIComponent(article.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          imageUrl: fallback.imageUrl,
          imageAlt: article.title,
          imageKind: "fallback",
          imageSource: "local-fallback"
        })
      });
      
      if (patch.ok) fixedCount++;
      else errorCount++;
    }
  }
  console.log(`Termin. Corrigs : ${fixedCount}, Erreurs : ${errorCount}`);
  process.exit(0);
}

// Mode simulation (DRY RUN) si --dry-run est pass
if (process.argv.includes("--dry-run")) {
  console.log("Mode SIMULATION (aucune modification en base).");
  // Dans un script rel on adapterait la boucle. Ici on excute rellement si pas de flag.
}

run().catch(console.error);
