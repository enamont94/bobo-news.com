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

type CategoryPageViewProps = {
  category: Category;
  articles: Article[];
};

export async function CategoryPageView({ category, articles }: CategoryPageViewProps) {
  // Deduplicate articles by slug to prevent duplicate cards
  const seenSlugs = new Set<string>();
  const uniqueArticles = articles.filter((article) => {
    if (!article.slug) return false;
    const slugKey = article.slug.toLowerCase();
    if (seenSlugs.has(slugKey)) return false;
    seenSlugs.add(slugKey);
    return true;
  });

  const categoryArticles = rankCategoryArticles(uniqueArticles.filter((article) => article.category.toLowerCase() === category.slug.toLowerCase()));

  if (categoryArticles.length === 0) {
    return (
      <div className="space-y-[var(--space-section)]">
        <AnalyticsBeacon eventType="page_view" pagePath={`/${category.slug}`} category={category.label} />
        <section className="border-b border-neutral-200 pb-4">
          <h1 className="text-2xl font-bold text-neutral-950 sm:text-3xl md:text-4xl">{category.label}</h1>
          <p className="mt-2 max-w-2xl text-sm font-medium leading-6 text-neutral-700 sm:mt-3 sm:text-base sm:leading-7">{category.description}</p>
        </section>
        <EmptyState
          title="Aucun article publié dans cette rubrique"
          description="Les prochains articles publiés dans cette catégorie apparaîtront ici automatiquement."
        />
      </div>
    );
  }

  const hero = pickHeroArticle(category.slug, categoryArticles);
  const heroId = hero?.id;
  
  const remainingAfterHero = categoryArticles.filter((article) => article.id !== heroId);
  const selectionArticles = remainingAfterHero.slice(0, 4);
  const followArticles = remainingAfterHero.slice(selectionArticles.length, selectionArticles.length + 4);
  const timelineArticles = remainingAfterHero.slice(selectionArticles.length + followArticles.length, selectionArticles.length + followArticles.length + 4);
  
  const rubriques = getCategoryDossiers(category.slug);

  return (
    <div className="space-y-[var(--space-section)]">
      <AnalyticsBeacon eventType="page_view" pagePath={`/${category.slug}`} category={category.label} />
      
      {/* Category Header (Title + Description) without Top-Ad to eliminate vertical blank spacer */}
      <section className="border-b border-neutral-200 pb-4">
        <h1 className="text-2xl font-bold text-neutral-950 sm:text-3xl md:text-4xl">{category.label}</h1>
        <p className="mt-2 max-w-2xl text-sm font-medium leading-6 text-neutral-700 sm:mt-3 sm:text-base sm:leading-7">{category.description}</p>
      </section>

      {/* Main 2-column layout */}
      <div className="grid gap-8 lg:grid-cols-[1fr_320px] lg:items-start">
        {/* Left Column: Hero Article + Follow Articles */}
        <div className="space-y-8">
          {hero && <HeroArticle article={hero} />}
          
          {followArticles.length > 0 && (
            <div className="space-y-6">
              <SectionHeader title="Dernières publications" />
              <div className="divide-y divide-neutral-200 border-y border-neutral-200">
                {followArticles.map((article) => (
                  <ArticleCard key={article.id} article={article} horizontal className="py-4" />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Sidebar */}
        <aside className="space-y-8">
          {selectionArticles.length > 0 && (
            <div className="space-y-4">
              <SectionHeader title="La sélection essentielle" />
              <div className="grid gap-4">
                {selectionArticles.map((article) => (
                  <ArticleCard key={article.id} article={article} compact />
                ))}
              </div>
            </div>
          )}

          {/* Partner Ad Slot placed in the sidebar below the Selection */}
          <AdSlot slot="category_sidebar" pagePath={`/${category.slug}`} />
        </aside>
      </div>

      {/* Bottom section: À suivre (Timeline Feed) */}
      {timelineArticles.length > 0 && (
        <section className="border-t border-neutral-200 pt-8">
          <SectionHeader title="À suivre" />
          <LiveFeed articles={timelineArticles} />
        </section>
      )}

      {/* Sport Dossiers / Rubriques Section */}
      {rubriques.length > 0 && (
        <DossierSection dossiers={rubriques} />
      )}
    </div>
  );
}

function pickHeroArticle(categorySlug: Category["slug"], articles: Article[]) {
  if (categorySlug === "sport") {
    return articles.find((article) => !article.isStale) ?? articles[0];
  }

  return articles[0];
}

function rankCategoryArticles(articles: Article[]) {
  return [...articles].sort((a, b) => {
    const freshnessDelta = (b.freshnessScore ?? 0) - (a.freshnessScore ?? 0);

    if (freshnessDelta !== 0) {
      return freshnessDelta;
    }

    return new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime();
  });
}

function takeUnique(articles: Article[], limit: number) {
  const seen = new Set<string>();
  const output: Article[] = [];

  for (const article of articles) {
    if (seen.has(article.id)) {
      continue;
    }

    seen.add(article.id);
    output.push(article);

    if (output.length >= limit) {
      break;
    }
  }

  return output;
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <section className="border border-neutral-200 bg-neutral-50 p-6">
      <h2 className="text-lg font-semibold text-neutral-950">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-neutral-600">{description}</p>
    </section>
  );
}
