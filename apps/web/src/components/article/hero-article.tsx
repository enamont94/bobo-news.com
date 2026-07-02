import Link from "next/link";
import { ArticleMeta } from "./article-meta";
import { CategoryBadge } from "./category-badge";
import { ImagePlaceholder } from "@/components/media/image-placeholder";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

type HeroArticleProps = {
  article: Article;
};

export function HeroArticle({ article }: HeroArticleProps) {
  return (
    <article className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
      <ImagePlaceholder label={article.imageAlt} className="aspect-[16/10] min-h-72" />
      <div>
        <CategoryBadge category={article.category} />
        <Link href={routes.article(article.slug)} className="group">
          <h1 className="mt-5 max-w-2xl text-3xl font-bold leading-tight text-neutral-950 group-hover:underline sm:text-4xl">
            {article.title}
          </h1>
        </Link>
        <p className="mt-5 max-w-xl text-base leading-7 text-neutral-700">{article.excerpt}</p>
        <div className="mt-7">
          <ArticleMeta article={article} />
        </div>
      </div>
    </article>
  );
}
