import { ArticleMarkdown } from "./article-markdown";
import type { Article } from "@/lib/types";
import { buildArticleMarkdown } from "@/lib/markdown";
import { extractArticleTakeaway } from "@/lib/article-insights";
import { ArticleTimeline } from "./article-timeline";

export function ArticleBody({ article }: { article: Article }) {
  const markdown = buildArticleMarkdown(article);
  const takeaway = extractArticleTakeaway(article);
  return <div className="@container"><div className="prose-news"><ArticleMarkdown content={markdown} /><ArticleTimeline article={article} />{takeaway.length ? <aside id="section-a-retenir" className="article-takeaway"><h2>À retenir</h2><ul>{takeaway.map((item) => <li key={item}>{item}</li>)}</ul></aside> : null}</div></div>;
}
