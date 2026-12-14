import { ArticleMarkdown } from "./article-markdown";
import type { Article } from "@/lib/types";
import { buildArticleMarkdown } from "@/lib/markdown";

/** Coupe le texte vers `ratio` de sa longueur, juste avant un intertitre (ou un paragraphe), pour y insérer un encart. */
function splitMarkdownMiddle(markdown: string, ratio = 0.5): [string, string] {
  const headings = [...markdown.matchAll(/\n(?=#{2,3} )/g)].map((match) => match.index ?? 0);
  const boundaries = headings.length >= 2 ? headings : [...markdown.matchAll(/\n\n(?=[^\n])/g)].map((match) => match.index ?? 0);
  if (boundaries.length < 2) return [markdown, ""];
  const middle = markdown.length * ratio;
  const cut = boundaries.reduce((best, index) => (Math.abs(index - middle) < Math.abs(best - middle) ? index : best), boundaries[0]);
  return [markdown.slice(0, cut), markdown.slice(cut)];
}

export function ArticleBody({ article, midContent, lateContent }: { article: Article; midContent?: React.ReactNode; lateContent?: React.ReactNode }) {
  const markdown = buildArticleMarkdown(article);
  const [firstHalf, secondHalf] = midContent ? splitMarkdownMiddle(markdown) : [markdown, ""];
  // Second encart facultatif, vers le milieu de la seconde moitié du texte (~3/4 de l'article).
  const [thirdQuarter, lastQuarter] = lateContent && secondHalf ? splitMarkdownMiddle(secondHalf) : [secondHalf, ""];

  return (
    <div className="@container">
      <div className="prose-news">
        <ArticleMarkdown content={firstHalf} />
        {midContent && secondHalf ? <div className="not-prose">{midContent}</div> : null}
        {thirdQuarter ? <ArticleMarkdown content={thirdQuarter} /> : null}
        {lateContent && lastQuarter ? <div className="not-prose">{lateContent}</div> : null}
        {lastQuarter ? <ArticleMarkdown content={lastQuarter} /> : null}
        {midContent && !secondHalf ? <div className="not-prose">{midContent}</div> : null}
      </div>
    </div>
  );
}
