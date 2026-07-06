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
        // auto-fill (et non auto-fit) : quand il y a peu d'articles (ex. "À lire aussi"
        // avec 1 ou 2 cartes), les colonnes ne s'étirent pas et les images restent
        // compactes au lieu de devenir géantes.
        gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${minColumnWidth}), 1fr))`,
      }}
    >
      {articles.map((article) => (
        <ArticleCard key={article.id} article={article} compact={compact} />
      ))}
    </div>
  );
}
