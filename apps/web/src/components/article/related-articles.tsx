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
    <section className="border-t border-neutral-200 pt-8">
      <SectionHeader title="À lire aussi" />
      <ArticleGrid articles={articles} compact minColumnWidth="190px" />
    </section>
  );
}
