import type { Article } from "@/lib/types";

type ArticleSourceProps = {
  article: Article;
};

export function ArticleSource({ article }: ArticleSourceProps) {
  if (!article.sourceName || article.sourceDisplay === "hidden") {
    return null;
  }

  const label = `Source : ${article.sourceName}`;

  if (article.sourceUrl) {
    return (
      <a href={article.sourceUrl} className="text-xs font-medium text-neutral-500 hover:text-neutral-900">
        {label}
      </a>
    );
  }

  return <p className="text-xs font-medium text-neutral-500">{label}</p>;
}
