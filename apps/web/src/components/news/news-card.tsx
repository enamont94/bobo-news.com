"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import type { NewsArticle } from "@/lib/news/types";
import { formatNewsDate } from "@/lib/news/format";
import { findFallbackImage } from "@/lib/news/find-image";

type NewsCardProps = {
  article: NewsArticle;
  priority?: boolean;
};

export function NewsCard({ article, priority = false }: NewsCardProps) {
  const [imageUrl, setImageUrl] = useState(article.imageUrl);

  return (
    <article className="flex h-full flex-col border border-neutral-200 bg-white">
      <div className="news-image-wrapper aspect-[16/9] w-full overflow-hidden bg-neutral-100">
        {imageUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={imageUrl}
            alt={article.imageAlt || article.title}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
            onError={() => setImageUrl(findFallbackImage(article.category))}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-neutral-200/70 text-sm font-semibold uppercase tracking-wide text-neutral-500">
            {article.categoryLabel}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-[var(--text-xs)] font-medium text-neutral-500">
          <span className="border border-neutral-950 px-2 py-1 font-semibold uppercase leading-none text-neutral-950">
            {article.categoryLabel}
          </span>
          <span>{article.sourceName}</span>
        </div>

        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="group"
        >
          <h3 className="text-base font-semibold leading-snug text-neutral-950 group-hover:underline line-clamp-3">
            {article.title}
          </h3>
        </a>

        {article.description ? (
          <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-neutral-600">
            {article.description}
          </p>
        ) : null}

        <div className="mt-4 flex items-center justify-between gap-2">
          <p className="text-[var(--text-xs)] text-neutral-500">
            {formatNewsDate(article.publishedAt)}
          </p>
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1 text-sm font-semibold text-neutral-950 hover:underline"
          >
            Lire l&apos;article
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
            <span className="sr-only">sur {article.sourceName}</span>
          </a>
        </div>
      </div>
    </article>
  );
}
