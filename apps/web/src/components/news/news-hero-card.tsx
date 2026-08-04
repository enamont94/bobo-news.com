"use client";

import { useState } from "react";
import { ArrowUpRight, ExternalLink } from "lucide-react";
import type { NewsArticle } from "@/lib/news/types";
import { formatNewsDate } from "@/lib/news/format";
import { findFallbackImage } from "@/lib/news/find-image";

type NewsHeroCardProps = {
  article: NewsArticle;
};

export function NewsHeroCard({ article }: NewsHeroCardProps) {
  const [imageUrl, setImageUrl] = useState(article.imageUrl);

  return (
    <article className="grid gap-6 border border-neutral-200 bg-white lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="news-image-wrapper aspect-[16/9] w-full overflow-hidden bg-neutral-100 lg:h-full">
        {imageUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={imageUrl}
            alt={article.imageAlt || article.title}
            loading="eager"
            fetchPriority="high"
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
            onError={() => setImageUrl(findFallbackImage(article.category))}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-neutral-200/70 text-base font-semibold uppercase tracking-wide text-neutral-500">
            {article.categoryLabel}
          </div>
        )}
      </div>

      <div className="flex flex-col justify-center p-6 lg:p-8">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="border border-neutral-950 px-2 py-1 text-[var(--text-xs)] font-semibold uppercase leading-none text-neutral-950">
            {article.categoryLabel}
          </span>
          <span className="text-sm font-medium text-neutral-500">{article.sourceName}</span>
        </div>

        <a href={article.url} target="_blank" rel="noopener noreferrer nofollow" className="group">
          <h2 className="text-2xl font-bold leading-tight text-neutral-950 group-hover:underline sm:text-3xl">
            {article.title}
          </h2>
        </a>

        {article.description ? (
          <p className="mt-4 line-clamp-4 text-base leading-7 text-neutral-600">
            {article.description}
          </p>
        ) : null}

        <div className="mt-6 flex items-center gap-4">
          <p className="text-sm text-neutral-500">{formatNewsDate(article.publishedAt)}</p>
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-2 border border-neutral-950 bg-neutral-950 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
          >
            Lire l&apos;article
            <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            <ExternalLink aria-hidden="true" className="sr-only" />
          </a>
        </div>
      </div>
    </article>
  );
}
