const URL_API = "https://bobonews-automation.nessimrami123.workers.dev/articles";
const MIN_IMAGE_BYTES = 10_000;

type ArticleItem = {
  title?: string;
  slug?: string;
  image_url?: string | null;
  image_kind?: string | null;
  image_alt?: string | null;
  image_credit?: string | null;
  image_source?: string | null;
};

async function runCheck() {
  console.log(`Interrogation de l'API publique : ${URL_API}...`);
  const response = await fetch(URL_API);
  if (!response.ok) throw new Error(`Erreur API : HTTP ${response.status}`);

  const payload = await response.json() as ArticleItem[] | { articles?: ArticleItem[]; data?: ArticleItem[]; value?: ArticleItem[] };
  const articles = Array.isArray(payload) ? payload : payload.articles ?? payload.data ?? payload.value ?? [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const seenImages = new Map<string, string>();
  let validImages = 0;

  for (const article of articles) {
    const title = article.title || "Sans titre";
    const slug = article.slug || "sans-slug";
    const imageUrl = article.image_url?.trim();

    if (!imageUrl) {
      errors.push(`${title} (${slug}) : image_url absent.`);
      continue;
    }
    if (!article.image_alt?.trim()) errors.push(`${title} (${slug}) : image_alt absent.`);
    if (!article.image_credit?.trim()) warnings.push(`${title} (${slug}) : crédit absent.`);
    if (!article.image_source?.trim()) warnings.push(`${title} (${slug}) : source absente.`);
    if (article.image_credit?.trim().toLowerCase() === "serper") warnings.push(`${title} (${slug}) : crédit générique « Serper ».`);

    const normalizedUrl = normalizeUrl(imageUrl);
    const previous = seenImages.get(normalizedUrl);
    if (previous) errors.push(`${title} (${slug}) : image dupliquée avec ${previous}.`);
    else seenImages.set(normalizedUrl, `${title} (${slug})`);

    try {
      const imageResponse = await fetch(resolveUrl(imageUrl));
      const contentType = imageResponse.headers.get("content-type") ?? "";
      const bytes = (await imageResponse.arrayBuffer()).byteLength;
      if (!imageResponse.ok) errors.push(`${title} (${slug}) : image HTTP ${imageResponse.status}.`);
      else if (!contentType.startsWith("image/")) errors.push(`${title} (${slug}) : type ${contentType || "inconnu"}.`);
      else {
        validImages += 1;
        const isLocal = imageUrl.startsWith("/") || imageUrl.includes("bobo-news.com");
        if (bytes < (isLocal ? 3_000 : MIN_IMAGE_BYTES)) warnings.push(`${title} (${slug}) : image très légère (${bytes} octets).`);
      }
    } catch (error) {
      errors.push(`${title} (${slug}) : image inaccessible (${error instanceof Error ? error.message : "erreur réseau"}).`);
    }
  }

  console.log(`\nArticles audités : ${articles.length}`);
  console.log(`Images valides : ${validImages}/${articles.length}`);
  console.log(`Doublons : ${[...seenImages.values()].length < articles.length ? "oui" : "non"}`);
  console.log(`Avertissements : ${warnings.length}`);
  warnings.forEach((warning) => console.warn(`  ⚠ ${warning}`));

  if (errors.length) {
    console.error("\n❌ ÉCHEC DU CONTRÔLE QUALITÉ DES IMAGES :");
    errors.forEach((error) => console.error(`  - ${error}`));
    process.exit(1);
  }

  console.log("\n✅ Contrôle qualité des images réussi");
}

function normalizeUrl(value: string) {
  try {
    const url = new URL(value);
    url.search = "";
    return url.toString().toLowerCase();
  } catch {
    return value.trim().toLowerCase();
  }
}

function resolveUrl(value: string) {
  return value.startsWith("/") ? `https://bobo-news.com${value}` : value;
}

runCheck().catch((error) => {
  console.error(`❌ Erreur d'exécution du contrôle QA : ${error instanceof Error ? error.message : "erreur inconnue"}`);
  process.exit(1);
});
