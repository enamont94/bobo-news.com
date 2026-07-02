import { AdSlot } from "@/components/ads/ad-slot";
import { ArticleCard } from "@/components/article/article-card";
import { HeroArticle } from "@/components/article/hero-article";
import { DossierSection } from "@/components/home/dossier-section";
import { LatestNews } from "@/components/home/latest-news";
import { LiveFeed } from "@/components/home/live-feed";
import { SectionHeader } from "@/components/ui/section-header";
import { dossiers } from "@/data/mock-dossiers";
import { getFeaturedArticles, getLatestArticles, getLiveFeed } from "@/lib/product-rules";
import type { Article, Category } from "@/lib/types";

type CategoryPageViewProps = {
  category: Category;
  articles: Article[];
};

export function CategoryPageView({ category, articles }: CategoryPageViewProps) {
  const [hero, ...rest] = articles;
  const sidebar = rest.slice(0, 4);
  const featured = rest.slice(0, 5);
  const categoryDossiers = dossiers.filter((dossier) => dossier.category === category.slug).slice(0, 4);

  return (
    <div className="space-y-10">
      <section className="grid gap-6 lg:grid-cols-[1fr_520px] lg:items-start">
        <div>
          <h1 className="text-4xl font-bold text-neutral-950">{category.label}</h1>
          <p className="mt-3 max-w-2xl text-base font-medium leading-7 text-neutral-700">{category.description}</p>
        </div>
        <AdSlot slot="category" className="min-h-20" />
      </section>

      {hero ? (
        <section className="grid gap-8 border-b border-neutral-200 pb-8 xl:grid-cols-[1fr_420px]">
          <HeroArticle article={hero} />
          <aside className="divide-y divide-neutral-200">
            {sidebar.map((article) => (
              <ArticleCard key={article.id} article={article} horizontal />
            ))}
          </aside>
        </section>
      ) : null}

      <section>
        <SectionHeader title="À la une" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {(featured.length > 0 ? featured : getFeaturedArticles(5)).map((article) => (
            <ArticleCard key={article.id} article={article} compact />
          ))}
        </div>
      </section>

      <AdSlot slot="category" />

      <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <LatestNews articles={getLatestArticles(5)} />
        <LiveFeed articles={getLiveFeed(5)} />
      </div>

      <DossierSection dossiers={categoryDossiers.length > 0 ? categoryDossiers : dossiers} />
    </div>
  );
}
