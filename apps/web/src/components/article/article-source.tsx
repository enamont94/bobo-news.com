import type { Article, ArticleSource as ArticleSourceItem } from "@/lib/types";

type ArticleSourceProps = {
  article: Article;
};

function hostLabel(url?: string) {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

/**
 * Sources de l'article : chaque information reprise est attribuée à son
 * origine (média, institution, communiqué), avec un lien vers le document
 * d'origine. Les doublons (même média) sont regroupés.
 */
export function ArticleSource({ article }: ArticleSourceProps) {
  if (article.sourceDisplay === "hidden") {
    return null;
  }

  const candidates: ArticleSourceItem[] = [...(article.sources ?? [])];
  if (!candidates.length && (article.sourceName || article.sourceUrl)) {
    candidates.push({ sourceName: article.sourceName, url: article.sourceUrl });
  }

  const byName = new Map<string, ArticleSourceItem & { label: string }>();
  for (const source of candidates) {
    const label = (source.sourceName ?? hostLabel(source.url) ?? source.title ?? "").trim();
    if (!label) continue;
    const key = label.toLocaleLowerCase("fr-FR");
    if (!byName.has(key)) byName.set(key, { ...source, label });
  }
  const sources = [...byName.values()].slice(0, 6);

  if (!sources.length) {
    return <p className="article-sources">Sources : informations publiques recoupées par la rédaction.</p>;
  }

  return (
    <p className="article-sources">
      <span>Sources : </span>
      {sources.map((source, index) => (
        <span key={source.label}>
          {source.url && /^https?:\/\//.test(source.url) ? (
            <a href={source.url} rel="noopener noreferrer" target="_blank">
              {source.label}
            </a>
          ) : (
            source.label
          )}
          {index < sources.length - 1 ? ", " : "."}
        </span>
      ))}
    </p>
  );
}
