import { ArticleCard } from "@/components/article/article-card";
import { SectionHeader } from "@/components/ui/section-header";
import type { Article } from "@/lib/types";

type FeaturedArticlesProps = {
  articles: Article[];
};

export function FeaturedArticles({ articles }: FeaturedArticlesProps) {
  return (
    <section>
      <SectionHeader title="À la une" />
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))]">
        {articles.map((article) => (
          <ArticleCard key={article.id} article={article} compact />
        ))}
      </div>
    </section>
  );
}
