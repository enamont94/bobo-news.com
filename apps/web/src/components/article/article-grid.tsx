import { ArticleCard } from "./article-card";
import type { Article } from "@/lib/types";

type ArticleGridProps = {
  articles: Article[];
  compact?: boolean;
  minColumnWidth?: string;
};

export function ArticleGrid({ articles, compact = false, minColumnWidth = "220px" }: ArticleGridProps) {
  return (
    <div
      className="grid gap-4"
      style={{
        gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${minColumnWidth}), 1fr))`,
      }}
    >
      {articles.map((article) => (
        <ArticleCard key={article.id} article={article} compact={compact} />
      ))}
    </div>
  );
}
