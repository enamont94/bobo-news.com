import { ArticleCard } from "@/components/article/article-card";
import { HeroArticle } from "@/components/article/hero-article";
import type { Article } from "@/lib/types";

type HomeHeroProps = {
  hero: Article;
  sideArticles: Article[];
};

export function HomeHero({ hero, sideArticles }: HomeHeroProps) {
  return (
    <section className="grid gap-8 border-b border-neutral-200 pb-8 xl:grid-cols-[1fr_320px]">
      <HeroArticle article={hero} />
      <div className="divide-y divide-neutral-200 border-t border-neutral-200 xl:border-t-0">
        {sideArticles.map((article) => (
          <ArticleCard key={article.id} article={article} horizontal compact />
        ))}
      </div>
    </section>
  );
}
