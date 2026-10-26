import { ArticleMarkdown } from "./article-markdown";
import type { Article } from "@/lib/types";
import { buildArticleMarkdown } from "@/lib/markdown";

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

  return (
    <div className="@container">
      <div className="prose-news">
        <ArticleMarkdown content={firstHalf} />
        {midContent && secondHalf ? <div className="not-prose">{midContent}</div> : null}
        {secondHalf ? <ArticleMarkdown content={secondHalf} /> : null}
        {midContent && !secondHalf ? <div className="not-prose">{midContent}</div> : null}
      </div>
    </div>
  );
}
