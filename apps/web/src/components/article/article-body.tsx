import { ArticleMarkdown } from "./article-markdown";
import type { Article } from "@/lib/types";
import { buildArticleMarkdown } from "@/lib/markdown";
import { extractArticleTakeaway } from "@/lib/article-insights";
import { ArticleTimeline } from "./article-timeline";

export function ArticleBody({ article }: { article: Article }) {
  const markdown = buildArticleMarkdown(article);
  const extracted = extractArticleTakeaway(article);
  const takeaway = extracted.length ? extracted : [article.excerpt];

  return (
    <div className="@container">
      <div className="prose-news">
        <ArticleMarkdown content={markdown} />
        <ArticleTimeline article={article} />
        <aside id="section-a-retenir" className="article-takeaway" aria-labelledby="article-takeaway-title">
          <h2 id="article-takeaway-title">À retenir</h2>
          <ul>{takeaway.slice(0, 5).map((item) => <li key={item}>{item}</li>)}</ul>
        </aside>
      </div>
    </div>
  );
}
