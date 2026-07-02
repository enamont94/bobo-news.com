import Link from "next/link";
import { ArticleMeta } from "./article-meta";
import { CategoryBadge } from "./category-badge";
import { ImagePlaceholder } from "@/components/media/image-placeholder";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { Article } from "@/lib/types";

type ArticleCardProps = {
  article: Article;
  compact?: boolean;
  horizontal?: boolean;
  className?: string;
};

export function ArticleCard({ article, compact = false, horizontal = false, className }: ArticleCardProps) {
  if (horizontal) {
    return (
      <article className={cn("grid grid-cols-[96px_1fr] gap-4 border-b border-neutral-200 py-4", className)}>
        <ImagePlaceholder label={article.imageAlt} className="min-h-20" />
        <div className="min-w-0">
          <Link href={routes.article(article.slug)} className="group">
            <h3 className="text-sm font-semibold leading-snug text-neutral-950 group-hover:underline">{article.title}</h3>
          </Link>
          {!compact ? <p className="mt-2 line-clamp-2 text-sm leading-6 text-neutral-600">{article.excerpt}</p> : null}
          <div className="mt-3">
            <ArticleMeta article={article} />
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className={cn("border border-neutral-200 bg-white", className)}>
      <ImagePlaceholder label={article.imageAlt} className="aspect-[4/3] min-h-0 border-x-0 border-t-0" />
      <div className="p-4">
        {!compact ? <CategoryBadge category={article.category} /> : null}
        <Link href={routes.article(article.slug)} className="group">
          <h3 className="mt-3 text-sm font-semibold leading-snug text-neutral-950 group-hover:underline">
            {article.title}
          </h3>
        </Link>
        {!compact ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-neutral-600">{article.excerpt}</p> : null}
        <div className="mt-4">
          <ArticleMeta article={article} />
        </div>
      </div>
    </article>
  );
}
