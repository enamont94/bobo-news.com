import { categories } from "@/data/mock-categories";
import { formatRelativeTime } from "@/lib/utils";
import type { Article } from "@/lib/types";

type ArticleMetaProps = {
  article: Article;
  showCategory?: boolean;
};

export function ArticleMeta({ article, showCategory = true }: ArticleMetaProps) {
  const category = categories.find((item) => item.slug === article.category)?.label ?? article.category;

  return (
    <p className="text-xs font-medium text-neutral-600">
      {formatRelativeTime(article.publishedAt)}
      {showCategory ? <span> · {category}</span> : null}
      <span> · {article.readingTime} min</span>
      {article.updatedAt ? <span> · Mis à jour</span> : null}
    </p>
  );
}
