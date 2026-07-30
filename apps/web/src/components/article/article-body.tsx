import type { Article } from "@/lib/types";
import { getArticleContentParagraphs, getArticleSectionParagraphs } from "@/lib/article-utils";

type ArticleBodyProps = {
  article: Article;
};

export function ArticleBody({ article }: ArticleBodyProps) {
  const context = getArticleSectionParagraphs(article, "context");
  const facts = article.sections?.facts ?? [];
  const perspective = getArticleSectionParagraphs(article, "perspective");
  const takeaway = article.sections?.takeaway ?? [];
  const contentParagraphs = getArticleContentParagraphs(article);

  if (!article.sections) {
    return (
      <div className="@container">
        <div className="prose-news">
          <EditorialSection id="section-1" title="Article" paragraphs={contentParagraphs} />
        </div>
      </div>
    );
  }

  return (
    <div className="@container">
      <div className="prose-news">
      <EditorialSection id="section-1" title="Contexte" paragraphs={context} />
      <EditorialSection id="section-2" title="Les faits" paragraphs={facts} quote={facts[1]} />
      <EditorialSection id="section-3" title="Perspective" paragraphs={perspective} />

      {takeaway.length ? (
        <aside id="section-4" className="article-takeaway my-10 p-5 sm:p-7">
          <h2>{"Ce qu'il faut retenir"}</h2>
          <ul className="mt-3 space-y-2">
            {takeaway.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </aside>
      ) : null}
    </div>
      </div>
  );
}

function EditorialSection({ id, title, paragraphs, quote }: { id: string; title: string; paragraphs: string[]; quote?: string }) {
  if (paragraphs.length === 0) {
    return null;
  }

  return (
    <section id={id}>
      <h2>{title}</h2>
      {paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {quote ? <blockquote className="article-pullquote">“{quote}”</blockquote> : null}
    </section>
  );
}
