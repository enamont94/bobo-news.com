import Link from "next/link";
import { ArticleMeta } from "./article-meta";
import { CategoryBadge } from "./category-badge";
import { EditorialBadge } from "./editorial-badge";
import { ArticleImage } from "@/components/media/article-image";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

type HeroArticleProps = {
  article: Article;
};

export function HeroArticle({ article }: HeroArticleProps) {
  return (
    <article className="article-thumb-row @container grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center">
      <div className="relative overflow-hidden empty:hidden">
        <ArticleImage
          src={article.imageUrl}
          alt={article.imageAlt ?? article.title}
          category={article.category}
          imageKind={article.imageKind}
          imageCredit={article.imageCredit}
          imageSource={article.imageSource}
          ratio="hero"
          priority
          id={article.id}
          slug={article.slug}
          title={article.title}
          tags={article.tags}
          className="aspect-[16/9] max-h-[200px] min-h-0 sm:max-h-[260px] @md:aspect-[16/10] @md:max-h-none"
        />
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={article.category} />
          <EditorialBadge badge={article.badge} />
        </div>
        <Link href={routes.article(article.slug)} className="group">
          <h1 className="mt-4 max-w-2xl text-2xl font-bold leading-tight text-neutral-950 group-hover:underline sm:mt-5 sm:text-3xl md:text-4xl">
            {article.title}
          </h1>
        </Link>
        <p className="mt-3 max-w-xl text-sm leading-7 text-neutral-700 sm:mt-5 sm:text-base">{article.chapo}</p>
        <div className="mt-5 sm:mt-7">
          <ArticleMeta article={article} />
        </div>
      </div>
    </article>
  );
}
