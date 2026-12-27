import { Fragment } from "react";
import { AdSlot } from "@/components/ads/ad-slot";
import { ArticleCard } from "@/components/article/article-card";
import { HeroArticle } from "@/components/article/hero-article";
import { SectionHeader } from "@/components/ui/section-header";
import { hasRealArticleImage } from "@/lib/article-image";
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
  // Toutes les publications restantes sont affichees, aucun article n'est tronque.
  // « Dernières publications » : ordre chronologique strict, avec ou sans image.
  const followArticles = remainingAfterHero
    .slice(selectionArticles.length)
    .sort((a, b) => (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0));

  return (
    <div className="space-y-[var(--space-section)]">
      
      {/* Category Header (Title + Description) without Top-Ad to eliminate vertical blank spacer */}
      <section className="border-b border-neutral-200 pb-4">
        <h1 className="text-2xl font-bold text-neutral-950 sm:text-3xl md:text-4xl">{category.label}</h1>
        <p className="mt-2 max-w-2xl text-sm font-medium leading-6 text-neutral-700 sm:mt-3 sm:text-base sm:leading-7">{category.description}</p>
      </section>

      <AdSlot slot="category_top" pagePath={`/${category.slug}`} />

      {/* Main 2-column layout */}
      <div className="grid gap-8 lg:grid-cols-[1fr_320px] lg:items-start">
        {/* Left Column: Hero Article + Follow Articles */}
        <div className="space-y-8">
          {hero && <HeroArticle article={hero} />}
          
          {followArticles.length > 0 && (
            <div className="space-y-6">
              <SectionHeader title="Dernières publications" />
              <div className="divide-y divide-neutral-200 border-y border-neutral-200">
                {followArticles.map((article, index) => (
                  <Fragment key={article.id}>
                    {index === Math.min(5, followArticles.length - 1) && index > 0 ? (
                      <AdSlot slot="category_in_feed" pagePath={`/${category.slug}`} className="py-4" />
                    ) : null}
                    <ArticleCard article={article} horizontal className="py-4" />
                  </Fragment>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Sidebar */}
        <aside className="category-sidebar space-y-8">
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

          <div className="sidebar-sticky-ad">
            <AdSlot slot="category_sidebar_2" pagePath={`/${category.slug}`} />
          </div>
        </aside>
      </div>

    </div>
  );
}

function pickHeroArticle(categorySlug: Category["slug"], articles: Article[]) {
  // À la une : de préférence un article illustré parmi les premiers.
  const pool = categorySlug === "sport" ? articles.filter((article) => !article.isStale) : articles;
  return pool.slice(0, 5).find(hasRealArticleImage) ?? pool[0] ?? articles[0];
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
