import type { Article } from "@/lib/types";

type ArticleSourceProps = {
  article: Article;
};

export function ArticleSource({ article }: ArticleSourceProps) {
  if (article.sourceDisplay === "hidden") {
    return null;
  }

  if (article.sources?.length) {
    return (
      <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs font-medium text-neutral-500">
        <span>Sources :</span>
        {article.sources.map((source) => {
          const label = source.sourceName ?? source.title ?? "Source";

          return source.url ? (
            <a key={source.url} href={source.url} className="hover:text-neutral-900">
              {label}
            </a>
          ) : (
            <span key={label}>{label}</span>
          );
        })}
      </div>
    );
  }

  if (!article.sourceName) {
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
