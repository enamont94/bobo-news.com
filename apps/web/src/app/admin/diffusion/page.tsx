import Link from "next/link";
import { AdminHeader } from "@/components/admin/admin-header";
import { SocialKit, type SocialKitItem } from "@/components/admin/social-kit";
import { getCategoryLabel } from "@/config/categories";
import { getArticleCanonical } from "@/lib/article-seo";
import { shareImageUrl } from "@/lib/page-metadata";
import { socialCaptions } from "@/lib/social";
import { getLiveSocialAccounts } from "@/services/social.service";
import { getAllArticles } from "@/services/articles.service";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/diffusion");
export const dynamic = "force-dynamic";

export default async function AdminDiffusionPage() {
  const articles = (await getAllArticles())
    .filter((article) => article.publishedAt)
    .sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime())
    .slice(0, 15);
  const accounts = await getLiveSocialAccounts();

  const items: SocialKitItem[] = articles.map((article) => {
    const canonical = getArticleCanonical(article);
    const categoryLabel = getCategoryLabel(article.category);
    return {
      id: article.id,
      title: article.title,
      url: canonical,
      publishedAt: article.publishedAt ?? "",
      category: categoryLabel,
      photo: article.imageUrl,
      visuals: {
        link: shareImageUrl(article.title, categoryLabel),
        square: shareImageUrl(article.title, categoryLabel, undefined, "square"),
        story: shareImageUrl(article.title, categoryLabel, undefined, "story"),
      },
      captions: socialCaptions({ title: article.title, excerpt: article.excerpt, tags: article.tags, categoryLabel }, canonical),
    };
  });

  return (
    <>
      <AdminHeader title="Diffusion" description="Textes prêts à publier et visuels aux bons formats pour chaque réseau. Les liens sont marqués pour mesurer le trafic venu de chaque réseau." />
      <section className="social-kit__intro">
        <p>
          <strong>Comptes affichés sur le site :</strong>{" "}
          {accounts.length ? accounts.map((account) => account.label).join(", ") : "aucun pour l’instant"}.
          {" "}Ajoutez ou modifiez les comptes dans <Link href="/admin/reseaux">Réseaux sociaux</Link>. La publication automatique et les statistiques se font dans le Studio Bobo News.
        </p>
        <p>
          <strong>Autres outils :</strong> le flux <a href="/rss.xml">bobo-news.com/rss.xml</a> peut être branché sur Meta Business Suite, LinkedIn, Buffer, Make ou Zapier pour publier chaque nouvel article.
        </p>
      </section>
      <SocialKit items={items} />
    </>
  );
}
