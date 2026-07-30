import { ArticleGrid } from "./article-grid";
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
    <section className="article-related border-t border-neutral-200 pt-10 sm:pt-14">
      <SectionHeader title="À lire aussi" />
      <p className="mb-6 max-w-xl text-sm leading-6 text-neutral-600">Prolongez cette lecture avec les analyses et reportages qui l’éclairent.</p>
      <ArticleGrid articles={articles} minColumnWidth="240px" />
    </section>
  );
}
