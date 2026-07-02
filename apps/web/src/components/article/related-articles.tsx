import { ArticleCard } from "./article-card";
import { SectionHeader } from "@/components/ui/section-header";
import type { Article } from "@/lib/types";

type RelatedArticlesProps = {
  articles: Article[];
};

export function RelatedArticles({ articles }: RelatedArticlesProps) {
  if (articles.length === 0) {
    return null;
  }

  return (
    <section className="border-t border-neutral-200 pt-8">
      <SectionHeader title="À lire aussi" />
      <div className="grid gap-4 sm:grid-cols-3">
        {articles.map((article) => (
          <ArticleCard key={article.id} article={article} compact />
        ))}
      </div>
    </section>
  );
}
