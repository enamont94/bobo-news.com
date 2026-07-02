import type { Article } from "@/lib/types";

type ArticleBodyProps = {
  article: Article;
};

export function ArticleBody({ article }: ArticleBodyProps) {
  return (
    <div className="prose-news">
      <EditorialSection title="Contexte" paragraphs={article.content.context} />
      <EditorialSection title="Les faits" paragraphs={article.content.facts} />

      <aside className="my-8 border-l-4 border-neutral-950 bg-neutral-50 p-5">
        <h2>{"Ce qu'il faut retenir"}</h2>
        <ul className="mt-3 space-y-2">
          {article.content.takeaway.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </aside>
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
