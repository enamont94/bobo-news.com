import Link from "next/link";
import { ArticleMeta } from "./article-meta";
import { ArticleSource } from "./article-source";
import { CategoryBadge } from "./category-badge";
import { ContentNatureBadge } from "@/components/article/content-nature-badge";
import { EditorialBadge } from "./editorial-badge";
import { ArticleImage } from "@/components/media/article-image";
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
      <article className={cn("@container border-b border-neutral-200 py-3 last:border-b-0 sm:py-4", className)}>
        <div className="article-thumb-row grid grid-cols-[60px_minmax(0,1fr)] gap-2 @md:grid-cols-[88px_minmax(0,1fr)] @md:gap-3 @lg:grid-cols-[112px_minmax(0,1fr)] @lg:gap-4">
          <ArticleImage
            src={article.imageUrl}
            alt={article.imageAlt ?? article.title}
            category={article.category}
            imageKind={article.imageKind}
            imageCredit={article.imageCredit}
            imageSource={article.imageSource}
            ratio="thumbnail"
            id={article.id}
            slug={article.slug}
            title={article.title}
            tags={article.tags}
            className="aspect-square min-h-0 @md:aspect-[4/3]"
          />
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <CategoryBadge category={article.category} /><ContentNatureBadge title={article.title} tags={article.tags} badge={article.badge} />
              <EditorialBadge badge={article.badge} compact />
            </div>
            <Link href={routes.article(article.slug)} className="group">
              <h3 className="text-sm font-semibold leading-snug text-neutral-950 group-hover:underline">{article.title}</h3>
            </Link>
            {!compact ? <p className="mt-2 line-clamp-2 text-sm leading-6 text-neutral-600">{article.excerpt}</p> : null}
            <div className="mt-3 space-y-1">
              <ArticleMeta article={article} />
              {!compact ? <ArticleSource article={article} /> : null}
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className={cn("@container border border-neutral-200 bg-white", className)}>
      <ArticleImage
        src={article.imageUrl}
        alt={article.imageAlt ?? article.title}
        category={article.category}
        imageKind={article.imageKind}
        imageCredit={article.imageCredit}
        imageSource={article.imageSource}
        ratio="card"
        id={article.id}
        slug={article.slug}
        title={article.title}
        tags={article.tags}
        className="aspect-[4/3] min-h-0 border-x-0 border-t-0"
      />
      <div className="p-4 @lg:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={article.category} /><ContentNatureBadge title={article.title} tags={article.tags} badge={article.badge} />
          <EditorialBadge badge={article.badge} compact />
        </div>
        <Link href={routes.article(article.slug)} className="group">
          <h3 className="mt-3 text-sm font-semibold leading-snug text-neutral-950 group-hover:underline @lg:text-base">
            {article.title}
          </h3>
        </Link>
        {!compact ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-neutral-600">{article.excerpt}</p> : null}
            <div className="mt-4 space-y-1">
              <ArticleMeta article={article} />
              <p className="text-xs font-medium text-neutral-500">Par la rédaction de Bobo News</p>
              {!compact ? <ArticleSource article={article} /> : null}
        </div>
      </div>
    </article>
  );
}
