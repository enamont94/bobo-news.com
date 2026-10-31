import { AdminHeader } from "@/components/admin/admin-header";
import { SocialKit, type SocialKitItem } from "@/components/admin/social-kit";
import { getCategoryLabel } from "@/config/categories";
import { getArticleCanonical } from "@/lib/article-seo";
import { shareImageUrl } from "@/lib/page-metadata";
import { getSocialAccounts, socialCaptions } from "@/lib/social";
import { getAllArticles } from "@/services/articles.service";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/diffusion");
export const dynamic = "force-dynamic";

export default async function AdminDiffusionPage() {
  const articles = (await getAllArticles())
    .filter((article) => article.publishedAt)
    .sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime())
    .slice(0, 15);
  const accounts = getSocialAccounts();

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
          {" "}Pour ajouter un compte officiel, renseignez sa variable dans Vercel (NEXT_PUBLIC_FACEBOOK_URL, NEXT_PUBLIC_INSTAGRAM_URL, NEXT_PUBLIC_TIKTOK_URL, NEXT_PUBLIC_LINKEDIN_URL, NEXT_PUBLIC_X_URL, NEXT_PUBLIC_YOUTUBE_URL) puis redéployez.
        </p>
        <p>
          <strong>Publication automatique :</strong> le flux <a href="/rss.xml">bobo-news.com/rss.xml</a> peut être branché sur Meta Business Suite, LinkedIn, Buffer, Make ou Zapier pour publier chaque nouvel article.
        </p>
      </section>
      <SocialKit items={items} />
    </>
  );
}
