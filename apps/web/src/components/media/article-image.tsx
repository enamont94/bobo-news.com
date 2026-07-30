"use client";

import { useState, useCallback } from "react";
import {
  normalizeArticleImageKind,
  isValidArticleImageUrl,
  type ArticleImageRatio,
} from "@/lib/article-image";
import type { ArticleImageKind, CategorySlug } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getLocalEditorialImage } from "@/lib/article-image-resolver";

const REAL_IMAGE_KINDS = ["source", "opengraph", "wikimedia", "pexels", "unsplash", "google_custom", "bing"];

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

export function ArticleImage({
  src,
  alt,
  category,
  imageKind,
  imageCredit,
  ratio = "card",
  priority = false,
  className,
  showCredit = false,
  id,
  slug,
  title,
  tags,
  sourceName,
}: ArticleImageProps) {
  const normalizedKind = normalizeArticleImageKind(imageKind, Boolean(src));
  const hasArticleSpecificImage = Boolean(src) && ["stock", "specific", "generated"].includes(normalizedKind);
  const localEditorialImage = !hasArticleSpecificImage && id && slug && title
    ? getLocalEditorialImage({ id, slug, title, category, tags, sourceName })
    : undefined;
  const resolvedSrc = hasArticleSpecificImage ? src : (localEditorialImage?.imageUrl ?? src);
  const resolvedAlt = hasArticleSpecificImage ? alt : (localEditorialImage?.alt ?? alt);
  const hasRealImage = isValidArticleImageUrl(resolvedSrc) && (!normalizedKind || REAL_IMAGE_KINDS.includes(normalizedKind as string) || normalizedKind === "generated");

  // Track errored URLs to prevent infinite loops
  const [errored, setErrored] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const needsImg = hasRealImage && !errored;

  const handleImageError = useCallback(() => {
    setErrored(true);
  }, []);

  return (
    <figure className="m-0 select-none">
      <div
        className={cn(
          "relative flex overflow-hidden bg-white text-neutral-950",
          ratioClasses[ratio],
          className,
        )}
      >
        {needsImg && !loaded ? <div className="absolute inset-0 animate-pulse bg-neutral-200" aria-hidden="true" /> : null}
        {needsImg ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={resolvedSrc!}
            alt={resolvedAlt}
            className="absolute inset-0 h-full w-full object-cover"
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            onError={handleImageError}
            onLoad={() => setLoaded(true)}
            style={{ opacity: loaded ? 1 : 0 }}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-neutral-100 text-neutral-400" aria-hidden="true" />
        )}
      </div>

      {showCredit && imageCredit && (
        <figcaption className="mt-2 text-xs leading-5 text-neutral-500">
          {imageCredit}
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
