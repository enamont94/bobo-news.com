const URL_API = "https://bobonews-automation.nessimrami123.workers.dev/articles";

interface ArticleItem {
  title?: string;
  slug?: string;
  image_url?: string | null;
  image_kind?: string | null;
}

async function runCheck() {
  console.log(`Interrogation de l'API publique : ${URL_API}...`);
  try {
    const res = await fetch(URL_API);
    if (!res.ok) {
      throw new Error(`Erreur de fetch de l'API (HTTP ${res.status})`);
    }

    const articles = (await res.json()) as ArticleItem[];
    const maxArticlesToCheck = Math.min(articles.length, 20);

    console.log(`Vérification des ${maxArticlesToCheck} premiers articles...`);

    let nullCount = 0;
    let fallbackCount = 0;
    const errors: string[] = [];

    for (let i = 0; i < maxArticlesToCheck; i++) {
      const article = articles[i];
      const title = article.title || "Sans titre";
      const slug = article.slug || "sans-slug";
      const imageUrl = article.image_url;
      const imageKind = article.image_kind;

      if (!imageUrl || imageUrl.trim() === "") {
        nullCount++;
        errors.push(`Article "${title}" (${slug}) : image_url est absent ou vide.`);
      }

      if (imageKind === "fallback") {
        fallbackCount++;
        errors.push(`Article "${title}" (${slug}) : image_kind est 'fallback'.`);
      }
    }

    if (errors.length > 0) {
      console.error("\n❌ ÉCHEC DU CONTRÔLE QUALITÉ DES IMAGES :");
      errors.forEach(err => console.error(`  - ${err}`));
      console.error(`\nBilan : ${maxArticlesToCheck} vérifiés, ${nullCount} image_url null/vide, ${fallbackCount} image_kind fallback.`);
      process.exit(1);
    }

    console.log(`\n✅ ${maxArticlesToCheck} articles vérifiés`);
    console.log(`✅ 0 image_url null`);
    console.log(`✅ 0 image_kind fallback`);
    process.exit(0);
  } catch (err: any) {
    console.error("❌ Erreur d'exécution du test QA :", err.message);
    process.exit(1);
  }
}

runCheck();
