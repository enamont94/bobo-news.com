import { getCategoryLabel } from "@/config/categories";
import { isBrandedVisualUrl } from "@/lib/article-image";
import { generatedVariant, isGeneratedImageUrl } from "@/lib/generated-image";
import { loadSharePhoto, renderShareCard } from "@/lib/share-card";
import { getArticleBySlug } from "@/services/articles.service";

/** Image de partage d'un article (1200×630) : sa photo, son titre et la signature Bobo News. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug).catch(() => undefined);
  if (!article) return renderShareCard({ title: "L’actualité, en clair", kicker: "Bobo News", photo: null });
  if (isGeneratedImageUrl(article.imageUrl)) return Response.redirect(generatedVariant(article.imageUrl, "og.jpg"), 307);
  const title = (article.seoTitle?.trim() || article.title).replace(/\s*[-–—|]\s*Bobo News\s*$/i, "");
  return renderShareCard({ title, kicker: getCategoryLabel(article.category) || "Actualité", photo: await loadSharePhoto(article.imageUrl), signedPhoto: isBrandedVisualUrl(article.imageUrl) });
}
