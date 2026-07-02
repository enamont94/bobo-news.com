import { formatRelativeTime } from "@/lib/utils";
import type { Article } from "@/lib/types";

type ArticleMetaProps = {
  article: Article;
  showCategory?: boolean;
};

export function ArticleMeta({ article, showCategory = true }: ArticleMetaProps) {
  return (
    <p className="text-xs font-medium text-neutral-600">
      {formatRelativeTime(article.publishedAt)}
      {showCategory ? <span> · {article.category.charAt(0).toUpperCase() + article.category.slice(1)}</span> : null}
      <span> · {article.readingTime} min</span>
    </p>
  );
}
