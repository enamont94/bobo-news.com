import { ArticleMarkdown } from "./article-markdown";
import type { Article } from "@/lib/types";
import { buildArticleMarkdown } from "@/lib/markdown";
import { ArticleTimeline } from "./article-timeline";

export function ArticleBody({ article }: { article: Article }) {
  const markdown = buildArticleMarkdown(article);

  return (
    <div className="@container">
      <div className="prose-news">
        <ArticleMarkdown content={markdown} />
        <ArticleTimeline article={article} />
      </div>
    </div>
  );
}
