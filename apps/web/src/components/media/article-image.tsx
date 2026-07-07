"use client";

import { useMemo, useState, useCallback } from "react";
import {
  normalizeArticleImageKind,
  type ArticleImageRatio,
} from "@/lib/article-image";
import { getLocalEditorialImage } from "@/lib/article-image-resolver";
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
  sourceName?: string;
  showCredit?: boolean;
};

const GLOBAL_FALLBACK = "/media/photos/generic/newsroom.webp";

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
  sourceName,
  showCredit = false,
}: ArticleImageProps) {
  // Construct a normalized article-like object for the resolvers
  const articleLike = useMemo(
    () => ({
      id: id ?? slug ?? title ?? alt,
      slug: slug ?? id ?? title ?? alt,
      title: title ?? alt,
      category,
      tags,
      sourceName,
      imageUrl: src,
      imageAlt: alt,
      imageCredit,
      imageSource,
      imageKind: normalizeArticleImageKind(imageKind, Boolean(src)),
    }),
    [alt, category, id, imageCredit, imageKind, imageSource, slug, src, sourceName, tags, title],
  );

  // Set to track errored image URLs to prevent infinite error loops
  const [erroredUrls, setErroredUrls] = useState<Set<string>>(() => new Set());

  // Determine local stock options for theme/category fallback
  const localFallback = useMemo(() => {
    try {
      return getLocalEditorialImage(articleLike);
    } catch {
      return undefined;
    }
  }, [articleLike]);

  // Priority Chain logic:
  // 1. Target URL (src) if valid and not errored
  // 2. Local stock (theme/category) if not errored
  // 3. Global final fallback newsroom.webp
  const { finalSrc, finalAlt, isFallback, resolvedKind } = useMemo(() => {
    // 1. Try original src (skip inline SVG fallbacks)
    const isDataImageSvg = src?.startsWith("data:image/svg+xml");
    if (src && src.trim().length > 0 && !erroredUrls.has(src) && !isDataImageSvg) {
      return {
        finalSrc: src,
        finalAlt: alt,
        isFallback: false,
        resolvedKind: normalizeArticleImageKind(imageKind, true),
      };
    }

    // 2. Try local theme/category stock image
    if (localFallback?.imageUrl && !erroredUrls.has(localFallback.imageUrl)) {
      return {
        finalSrc: localFallback.imageUrl,
        finalAlt: localFallback.alt || alt,
        isFallback: true,
        resolvedKind: "stock" as ArticleImageKind,
      };
    }

    // 3. Fallback to global final fallback newsroom.webp
    return {
      finalSrc: GLOBAL_FALLBACK,
      finalAlt: "Illustration éditoriale Bobo News",
      isFallback: true,
      resolvedKind: "fallback" as ArticleImageKind,
    };
  }, [src, alt, imageKind, localFallback, erroredUrls]);

  const handleImageError = useCallback(() => {
    setErroredUrls((prev) => {
      const next = new Set(prev);
      next.add(finalSrc);
      return next;
    });
  }, [finalSrc]);

  // Credit extraction
  const credit = useMemo(() => {
    if (resolvedKind === "stock" && localFallback?.credit) {
      return localFallback.credit;
    }
    if (resolvedKind === "specific" || resolvedKind === "source") {
      return imageCredit;
    }
    return undefined;
  }, [resolvedKind, localFallback, imageCredit]);

  return (
    <figure className="m-0 select-none">
      <div
        className={cn(
          "relative flex overflow-hidden bg-neutral-200 text-neutral-950",
          ratioClasses[ratio],
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={finalSrc}
          alt={finalAlt}
          className="absolute inset-0 h-full w-full object-cover"
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          onError={handleImageError}
        />

        {/* Fallback label overlay (only for accessibility / style context if displaying fallback images) */}
        {isFallback && (
          <>
            <div
              className={cn(
                "absolute bottom-0 left-0 h-1 w-full",
                localFallback?.accent ?? "bg-neutral-500",
              )}
              aria-hidden="true"
            />
            <div className="absolute inset-0 bg-black/10" aria-hidden="true" />
            <div className="relative z-10 flex h-full w-full items-end p-3 sm:p-4">
              <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-white drop-shadow-sm sm:text-xs">
                {localFallback?.label ?? category}
              </span>
            </div>
          </>
        )}

        {!isFallback && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent pointer-events-none" aria-hidden="true" />
        )}
      </div>

      {showCredit && credit && (
        <figcaption className="mt-2 text-xs leading-5 text-neutral-500">
          {credit}
        </figcaption>
      )}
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
