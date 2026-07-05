import { ArticleCard } from "@/components/article/article-card";
import { HeroArticle } from "@/components/article/hero-article";
import type { Article } from "@/lib/types";

type HomeHeroProps = {
  hero: Article;
  sideArticles: Article[];
};

export function HomeHero({ hero, sideArticles }: HomeHeroProps) {
  return (
    <section className="grid gap-6 border-b border-neutral-200 pb-6 sm:gap-8 sm:pb-8 lg:grid-cols-[1fr_320px]">
      <HeroArticle article={hero} />
      <aside className="divide-y divide-neutral-200 border-t border-neutral-200 pt-6 lg:border-t-0 lg:pt-0">
        {sideArticles.map((article) => (
          <ArticleCard key={article.id} article={article} horizontal compact />
        ))}
      </aside>
    </section>
  );
}
