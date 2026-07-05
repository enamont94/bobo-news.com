import Link from "next/link";
import { ArticleMeta } from "./article-meta";
import { CategoryBadge } from "./category-badge";
import { EditorialBadge } from "./editorial-badge";
import { ImagePlaceholder } from "@/components/media/image-placeholder";
import { routes } from "@/lib/routes";
import type { Article } from "@/lib/types";

type HeroArticleProps = {
  article: Article;
};

export function HeroArticle({ article }: HeroArticleProps) {
  return (
    <article className="@container grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center">
      <ImagePlaceholder
        label={article.imageAlt}
        category={article.category}
        src={article.imageUrl}
        className="aspect-[16/9] max-h-[260px] min-h-0 @md:aspect-[16/10] @md:max-h-none"
      />
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={article.category} />
          <EditorialBadge badge={article.badge} />
        </div>
        <Link href={routes.article(article.slug)} className="group">
          <h1 className="mt-5 max-w-2xl text-3xl font-bold leading-tight text-neutral-950 group-hover:underline md:text-4xl">
            {article.title}
          </h1>
        </Link>
        <p className="mt-5 max-w-xl text-base leading-7 text-neutral-700">{article.chapo}</p>
        <div className="mt-7">
          <ArticleMeta article={article} />
        </div>
      </div>
    </article>
  );
}
