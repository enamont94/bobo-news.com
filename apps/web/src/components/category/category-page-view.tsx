import { AdSlot } from "@/components/ads/ad-slot";
import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { ArticleCard } from "@/components/article/article-card";
import { HeroArticle } from "@/components/article/hero-article";
import { DossierSection } from "@/components/home/dossier-section";
import { LatestNews } from "@/components/home/latest-news";
import { LiveFeed } from "@/components/home/live-feed";
import { SectionHeader } from "@/components/ui/section-header";
import { dossiers, getCategoryDossiers } from "@/data/mock-dossiers";
import type { Article, Category } from "@/lib/types";
import { getFeaturedArticles, getLatestArticles, getTimelineItems } from "@/services/articles.service";

type CategoryPageViewProps = {
  category: Category;
  articles: Article[];
};

export async function CategoryPageView({ category, articles }: CategoryPageViewProps) {
  const [hero, ...rest] = articles;
  const sidebar = rest.slice(0, 4);
  const featured = rest.slice(0, 5);
  const rubriques = getCategoryDossiers(category.slug);
  const [fallbackFeatured, latestArticles, timelineItems] = await Promise.all([
    getFeaturedArticles(5),
    getLatestArticles(5),
    getTimelineItems(5),
  ]);

  return (
    <div className="space-y-[var(--space-section)]">
      <AnalyticsBeacon eventType="page_view" pagePath={`/${category.slug}`} category={category.label} />
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,520px)] lg:items-start">
        <div>
          <h1 className="text-3xl font-bold text-neutral-950 md:text-4xl">{category.label}</h1>
          <p className="mt-3 max-w-2xl text-base font-medium leading-7 text-neutral-700">{category.description}</p>
        </div>
        <AdSlot slot="category_sidebar" pagePath={`/${category.slug}`} className="min-h-20" />
      </section>

      {hero ? (
        <section className="grid gap-8 border-b border-neutral-200 pb-8 xl:grid-cols-[minmax(0,1fr)_minmax(300px,420px)]">
          <HeroArticle article={hero} />
          <aside className="divide-y divide-neutral-200">
            {sidebar.map((article) => (
              <ArticleCard key={article.id} article={article} horizontal />
            ))}
          </aside>
        </section>
      ) : (
        <section className="border border-neutral-200 bg-neutral-50 p-6">
          <h2 className="text-lg font-semibold text-neutral-950">Aucun article publié dans cette rubrique</h2>
          <p className="mt-2 text-sm leading-6 text-neutral-600">
            Les prochains articles publiés dans cette catégorie apparaîtront ici automatiquement.
          </p>
        </section>
      )}

      <section>
        <SectionHeader title="La sélection essentielle" />
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr))]">
          {(featured.length > 0 ? featured : fallbackFeatured).map((article) => (
            <ArticleCard key={article.id} article={article} compact />
          ))}
        </div>
      </section>

      <AdSlot slot="category_sidebar" pagePath={`/${category.slug}`} />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <LatestNews articles={latestArticles} />
        <LiveFeed articles={timelineItems} />
      </div>

      <DossierSection dossiers={rubriques.length > 0 ? rubriques : dossiers} />
    </div>
  );
}
