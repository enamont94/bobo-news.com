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
          <EditorialSection title="Article" paragraphs={contentParagraphs} />
        </div>
      </div>
    );
  }

  return (
    <div className="@container">
      <div className="prose-news">
      <EditorialSection title="Contexte" paragraphs={context} />
      <EditorialSection title="Les faits" paragraphs={facts} />
      <EditorialSection title="Perspective" paragraphs={perspective} />

      {takeaway.length ? (
        <aside className="my-8 border-l-4 border-neutral-950 bg-neutral-50 p-5">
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

function EditorialSection({ title, paragraphs }: { title: string; paragraphs: string[] }) {
  if (paragraphs.length === 0) {
    return null;
  }

  return (
    <section>
      <h2>{title}</h2>
      {paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </section>
  );
}
