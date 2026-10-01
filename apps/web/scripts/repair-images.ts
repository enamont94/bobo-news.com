import { callWorker } from "../src/lib/server/worker-api";
import { isValidArticleImageUrl } from "../src/lib/article-image";

type ArticleImageAuditRow = {
  id: string | number;
  slug?: string;
  title?: string;
  image_url?: string | null;
  image_credit?: string | null;
  image_source?: string | null;
  image_kind?: string | null;
};

async function run() {
  const result = await callWorker<ArticleImageAuditRow[]>("/articles/admin?limit=1000");
  if (!result.ok || !Array.isArray(result.data)) throw new Error(result.message ?? "Inventaire indisponible.");
  const findings = result.data.flatMap((article) => {
    const reasons: string[] = [];
    if (!article.image_url || !isValidArticleImageUrl(article.image_url)) reasons.push("image_absente_ou_invalide");
    if (["fallback", "stock"].includes(article.image_kind ?? "")) reasons.push("image_generique");
    if (article.image_url?.includes("cover-c3d3c5941cef07ef.webp")) reasons.push("logo_sci_confirme");
    if (article.image_url && (!article.image_credit || !article.image_source)) reasons.push("droits_ou_source_incomplets");
    return reasons.length ? [{ id: article.id, slug: article.slug, title: article.title, reasons }] : [];
  });
  console.log(JSON.stringify({ dryRun: true, scanned: result.data.length, findings }, null, 2));
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
