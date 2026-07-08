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
  const categoryArticles = rankCategoryArticles(articles.filter((article) => article.category.toLowerCase() === category.slug.toLowerCase()));
  const hero = pickHeroArticle(category.slug, categoryArticles);
  const heroId = hero?.id;
  const remainingAfterHero = takeUnique(categoryArticles.filter((article) => article.id !== heroId), 10);
  const selectionArticles = remainingAfterHero.slice(0, 4);
  const remainingAfterSelection = remainingAfterHero.slice(selectionArticles.length);
  const followArticles = remainingAfterSelection.slice(0, 4);
  const timelineArticles = remainingAfterSelection.slice(followArticles.length, followArticles.length + 4);
  const rubriques = getCategoryDossiers(category.slug);

  return (
    <div className="space-y-[var(--space-section)]">
      <AnalyticsBeacon eventType="page_view" pagePath={`/${category.slug}`} category={category.label} />
      <section className="grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,520px)] lg:items-start">
        <div>
          <h1 className="text-2xl font-bold text-neutral-950 sm:text-3xl md:text-4xl">{category.label}</h1>
          <p className="mt-2 max-w-2xl text-sm font-medium leading-6 text-neutral-700 sm:mt-3 sm:text-base sm:leading-7">{category.description}</p>
        </div>
        <AdSlot slot="category_sidebar" pagePath={`/${category.slug}`} className="min-h-20" />
      </section>

      {hero ? (
        <section className="grid gap-6 border-b border-neutral-200 pb-6 sm:gap-8 sm:pb-8 xl:grid-cols-[minmax(0,1fr)_minmax(300px,420px)]">
          <HeroArticle article={hero} />
          <aside className="space-y-4">
            {selectionArticles.length ? (
              <section>
                <SectionHeader title="La sélection essentielle" />
                <div className="grid gap-4">
                  {selectionArticles.map((article) => (
                    <ArticleCard key={article.id} article={article} compact />
                  ))}
                </div>
              </section>
            ) : (
              <EmptyState
                title={category.slug === "sport" ? "La rubrique Sport est en cours d'actualisation" : "Aucune sélection disponible"}
                description={
                  category.slug === "sport"
                    ? "Les derniers résultats et analyses seront publiés prochainement."
                    : "Les prochains articles publiés dans cette rubrique apparaîtront ici automatiquement."
                }
              />
            )}
          </aside>
        </section>
      ) : category.slug === "sport" && categoryArticles.length > 0 ? (
        <EmptyState
          title="La rubrique Sport est en cours d'actualisation"
          description="Les derniers résultats et analyses seront publiés prochainement."
        />
      ) : (
        <EmptyState
          title="Aucun article publié dans cette rubrique"
          description="Les prochains articles publiés dans cette catégorie apparaîtront ici automatiquement."
        />
      )}

      {followArticles.length ? (
        <section>
          <SectionHeader title="À suivre" />
          <LatestNews articles={followArticles} />
        </section>
      ) : (
        <EmptyState
          title="Aucun autre article publié pour le moment"
          description={category.slug === "sport" ? "La rubrique Sport sera enrichie au fil des prochaines publications." : "De nouveaux articles viendront compléter cette rubrique prochainement."}
        />
      )}

      {timelineArticles.length ? (
        <section>
          <SectionHeader title="En continu" />
          <LiveFeed articles={timelineArticles} />
        </section>
      ) : null}

      <DossierSection dossiers={rubriques.length > 0 ? rubriques : dossiers} />

      <AdSlot slot="category_sidebar" pagePath={`/${category.slug}`} />
    </div>
  );
}

function pickHeroArticle(categorySlug: Category["slug"], articles: Article[]) {
  if (categorySlug === "sport") {
    return articles.find((article) => !article.isStale) ?? undefined;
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
