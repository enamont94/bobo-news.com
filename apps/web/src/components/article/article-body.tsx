import { ArticleMarkdown } from "./article-markdown";
import type { Article } from "@/lib/types";
import { buildArticleMarkdown } from "@/lib/markdown";

export function ArticleBody({ article }: { article: Article }) {
  const markdown = buildArticleMarkdown(article);
  const takeaway = article.sections?.takeaway ?? [];
  return <div className="@container"><div className="prose-news"><ArticleMarkdown content={markdown} />{takeaway.length ? <aside id="section-a-retenir" className="article-takeaway my-10 p-5 sm:p-7"><h2>Ce qu’il faut retenir</h2><ul>{takeaway.map((item) => <li key={item}>{item}</li>)}</ul></aside> : null}</div></div>;
}
