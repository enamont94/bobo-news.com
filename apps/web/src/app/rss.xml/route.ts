import { isGeneratedImageUrl } from "@/lib/generated-image";
import { getCategoryLabel } from "@/config/categories";
import { getArticleCanonical, getArticleSeoDescription } from "@/lib/article-seo";
import { getAllArticles } from "@/services/articles.service";

// Flux RSS des derniers articles : point d'entrée unique pour la diffusion
// automatique (Meta Business Suite, LinkedIn, Buffer, Zapier, Make, IFTTT…).
export const revalidate = 300;

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export async function GET() {
  const articles = (await getAllArticles())
    .filter((article) => article.publishedAt)
    .sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime())
    .slice(0, 50);

  const items = articles.map((article) => {
    const link = getArticleCanonical(article);
    const image = article.imageUrl && /^https:\/\//.test(article.imageUrl) ? article.imageUrl : undefined;
    return `    <item>
      <title>${escapeXml(article.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <description>${escapeXml(getArticleSeoDescription(article))}</description>
      <category>${escapeXml(getCategoryLabel(article.category))}</category>
      <pubDate>${new Date(article.publishedAt!).toUTCString()}</pubDate>${image ? `
      <media:content url="${escapeXml(image)}" medium="image" type="image/webp" width="1200" height="675">${isGeneratedImageUrl(image) ? `<media:credit>${escapeXml(article.imageCredit ?? "")}</media:credit>` : ""}</media:content>
      <enclosure url="${escapeXml(image)}" type="image/webp" length="0" />` : ""}
    </item>`;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Bobo News</title>
    <link>https://bobo-news.com</link>
    <description>L’actualité essentielle, fiable et indépendante.</description>
    <language>fr-FR</language>
    <atom:link href="https://bobo-news.com/rss.xml" rel="self" type="application/rss+xml" />
${items.join("\n")}
  </channel>
</rss>`;

  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=300" } });
}
