import type { Article, ArticleSource as ArticleSourceItem } from "@/lib/types";
import { isPressSource } from "@/lib/source-policy";

type ArticleSourceProps = {
  article: Article;
};

const METHOD_NOTE = "informations publiques recoupées par la rédaction";

/**
 * Affiche les sources primaires de l'article. Les autres médias (« confrères »)
 * ne sont jamais cités : sans source primaire, une mention de méthode les remplace.
 */
export function ArticleSource({ article }: ArticleSourceProps) {
  if (article.sourceDisplay === "hidden") {
    return null;
  }

  const primarySources: ArticleSourceItem[] = (article.sources ?? []).filter((source) => !isPressSource(source.sourceName, source.title, source.url));
  if (!article.sources?.length && article.sourceName && !isPressSource(article.sourceName, article.sourceUrl)) {
    primarySources.push({ sourceName: article.sourceName, url: article.sourceUrl });
  }

  if (!primarySources.length) {
    return <p className="text-xs font-medium text-neutral-500">Sources : {METHOD_NOTE}.</p>;
  }

  return (
    <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs font-medium text-neutral-500">
      <span>Sources :</span>
      {primarySources.map((source) => {
        const label = source.sourceName ?? source.title ?? "Source";
        return source.url ? (
          <a key={source.url} href={source.url} rel="noopener" className="hover:text-neutral-900">
            {label}
          </a>
        ) : (
          <span key={label}>{label}</span>
        );
      })}
    </div>
  );
}
