import { ArticleCard } from "@/components/article/article-card";
import { SectionHeader } from "@/components/ui/section-header";
import type { Article } from "@/lib/types";

type TrendingTopicsProps = {
  articles: Article[];
};

export function TrendingTopics({ articles }: TrendingTopicsProps) {
  return (
    <section>
      <SectionHeader title="Tendances" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {articles.map((article) => (
          <ArticleCard key={article.id} article={article} />
        ))}
      </div>
    </section>
  );
}
