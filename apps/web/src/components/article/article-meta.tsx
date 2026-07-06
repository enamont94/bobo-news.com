import { categories } from "@/data/mock-categories";
import { formatPublicationDate } from "@/lib/date-utils";
import type { Article } from "@/lib/types";

type ArticleMetaProps = {
  article: Article;
  showCategory?: boolean;
  mode?: "card" | "article";
};

export function ArticleMeta({ article, showCategory = true, mode = "card" }: ArticleMetaProps) {
  const category = categories.find((item) => item.slug === article.category)?.label ?? article.category;

  return (
    <p className="text-xs font-medium text-neutral-600">
      {formatPublicationDate(article.publishedAt, mode)}
      {showCategory ? <span> · {category}</span> : null}
      <span> · {article.readingTime} min</span>
      {article.updatedAt ? <span> · Mis à jour</span> : null}
    </p>
  );
}
