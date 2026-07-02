import type { Article } from "@/lib/types";

type ArticleBodyProps = {
  article: Article;
};

export function ArticleBody({ article }: ArticleBodyProps) {
  const takeaway = article.content.at(-1);
  const body = article.content.slice(0, -1);

  return (
    <div className="prose-news">
      {body.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {takeaway ? (
        <aside className="my-8 border-l-4 border-neutral-950 bg-neutral-50 p-5">
          <h2>{"Ce qu'il faut retenir"}</h2>
          <p>{takeaway.replace("Ce qu'il faut retenir : ", "")}</p>
        </aside>
      ) : null}
    </div>
  );
}
