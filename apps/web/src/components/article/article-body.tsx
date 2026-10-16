import { ArticleMarkdown } from "./article-markdown";
import type { Article } from "@/lib/types";
import { buildArticleMarkdown } from "@/lib/markdown";
import { extractArticleTakeaway } from "@/lib/article-insights";
import { ArticleTimeline } from "./article-timeline";

/** Coupe le texte au milieu, juste avant un intertitre (ou un paragraphe), pour y insérer un encart. */
function splitMarkdownMiddle(markdown: string): [string, string] {
  const headings = [...markdown.matchAll(/\n(?=#{2,3} )/g)].map((match) => match.index ?? 0);
  const boundaries = headings.length >= 2 ? headings : [...markdown.matchAll(/\n\n(?=[^\n])/g)].map((match) => match.index ?? 0);
  if (boundaries.length < 2) return [markdown, ""];
  const middle = markdown.length / 2;
  const cut = boundaries.reduce((best, index) => (Math.abs(index - middle) < Math.abs(best - middle) ? index : best), boundaries[0]);
  return [markdown.slice(0, cut), markdown.slice(cut)];
}

export function ArticleBody({ article, midContent }: { article: Article; midContent?: React.ReactNode }) {
  const markdown = buildArticleMarkdown(article);
  const [firstHalf, secondHalf] = midContent ? splitMarkdownMiddle(markdown) : [markdown, ""];
  const extracted = extractArticleTakeaway(article);
  const takeaway = extracted.length ? extracted : [article.excerpt];

  return (
    <div className="@container">
      <div className="prose-news">
        <ArticleMarkdown content={firstHalf} />
        {midContent && secondHalf ? <div className="not-prose">{midContent}</div> : null}
        {secondHalf ? <ArticleMarkdown content={secondHalf} /> : null}
        {midContent && !secondHalf ? <div className="not-prose">{midContent}</div> : null}
        <ArticleTimeline article={article} />
        <aside id="section-a-retenir" className="article-takeaway" aria-labelledby="article-takeaway-title">
          <h2 id="article-takeaway-title">À retenir</h2>
          <ul>{takeaway.slice(0, 5).map((item) => <li key={item}>{item}</li>)}</ul>
        </aside>
      </div>
    </div>
  );
}
