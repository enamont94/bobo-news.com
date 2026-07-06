"use client";

import { useMemo, useState } from "react";
import {
  getArticleImage,
  getFallbackImageForArticle,
  isValidArticleImageUrl,
  normalizeArticleImageKind,
  type ArticleImageRatio,
} from "@/lib/article-image";
import type { ArticleImageKind, CategorySlug } from "@/lib/types";
import { cn } from "@/lib/utils";

type ArticleImageProps = {
  src?: string;
  alt: string;
  category: CategorySlug;
  imageKind?: ArticleImageKind | string;
  imageCredit?: string;
  imageSource?: string;
  ratio?: ArticleImageRatio;
  priority?: boolean;
  className?: string;
  id?: string;
  slug?: string;
  title?: string;
  tags?: string[];
  showCredit?: boolean;
};

export function ArticleImage({
  src,
  alt,
  category,
  imageKind,
  imageCredit,
  imageSource,
  ratio = "card",
  priority = false,
  className,
  id,
  slug,
  title,
  tags,
  showCredit = false,
}: ArticleImageProps) {
  const articleLike = useMemo(
    () => ({
      id: id ?? slug ?? title ?? alt,
      slug: slug ?? id ?? title ?? alt,
      title: title ?? alt,
      category,
      tags,
      imageUrl: src,
      imageAlt: alt,
      imageCredit,
      imageSource,
      imageKind: normalizeArticleImageKind(imageKind, Boolean(src)),
    }),
    [alt, category, id, imageCredit, imageKind, imageSource, slug, src, tags, title],
  );
  const resolved = useMemo(() => getArticleImage(articleLike), [articleLike]);
  const [erroredSrc, setErroredSrc] = useState<string | undefined>(undefined);
  const hasErrored = Boolean(resolved.src && erroredSrc === resolved.src);
  const fallback = resolved.fallback ?? getFallbackImageForArticle(articleLike);
  const finalSrc = hasErrored ? fallback.imageUrl : resolved.src;
  const finalAlt = hasErrored ? fallback.alt : resolved.alt;
  const isFallback = resolved.isFallback || hasErrored || !isValidArticleImageUrl(src);
  const credit = !isFallback ? resolved.imageCredit : undefined;

  return (
    <figure className="m-0">
      <div
        className={cn(
          "relative flex overflow-hidden bg-neutral-100 text-neutral-950",
          ratioClasses[ratio],
          isFallback ? cn(fallback?.className, "items-end bg-cover bg-center") : undefined,
          className,
        )}
        style={isFallback && fallback ? { backgroundImage: `url("${fallback.imageUrl}")` } : undefined}
        role={isFallback ? "img" : undefined}
        aria-label={isFallback ? finalAlt : undefined}
      >
        {isFallback ? (
          <>
            <div className="absolute inset-x-0 top-0 h-px bg-white/80" aria-hidden="true" />
            <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full border border-white/70 bg-white/30" aria-hidden="true" />
            <div className="absolute -bottom-10 left-6 h-32 w-32 rounded-full border border-white/70 bg-white/25" aria-hidden="true" />
            <div className={cn("absolute bottom-0 left-0 h-1.5 w-full", fallback?.accent)} aria-hidden="true" />
            <div className="relative z-10 flex h-full w-full items-end p-3 sm:p-4">
              <span className="bg-white/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-900 shadow-sm">
                {fallback?.label ?? category}
              </span>
            </div>
          </>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={finalSrc}
              alt={finalAlt}
              className="absolute inset-0 h-full w-full object-cover"
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              onError={() => setErroredSrc(finalSrc)}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" aria-hidden="true" />
          </>
        )}
      </div>
      {showCredit && credit ? <figcaption className="mt-2 text-xs leading-5 text-neutral-500">{credit}</figcaption> : null}
    </figure>
  );
}

const ratioClasses: Record<ArticleImageRatio, string> = {
  hero: "aspect-[16/9] min-h-0 w-full",
  card: "aspect-[4/3] min-h-0 w-full",
  related: "aspect-[4/3] min-h-0 w-full",
  inline: "aspect-[16/9] min-h-0 w-full",
  thumbnail: "aspect-square min-h-0 w-full",
};
