"use client";

import { useState, useCallback } from "react";
import {
  getFallbackImageForArticle,
  isValidArticleImageUrl,
  type ArticleImageRatio,
} from "@/lib/article-image";
import type { ArticleImageKind, CategorySlug } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getCategoryLabel } from "@/config/categories";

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
  title,
  imageCredit,
  ratio = "card",
  priority = false,
  className,
  id,
  slug,
  tags,
  showCredit = false,
}: ArticleImageProps) {
  const isEditorialPlaceholder = Boolean(src && /^\/media\/photos\/editorial\//i.test(src));
  const resolvedSrc = src && isValidArticleImageUrl(src) && !isEditorialPlaceholder ? src : undefined;
  const resolvedAlt = decodeHtmlEntities(title || alt);
  const fallbackSrc = getFallbackImageForArticle({
    id: id ?? "article-image",
    slug: slug ?? title ?? "article-image",
    title: title ?? alt,
    category,
    tags,
  }).imageUrl;

  // Track errored URLs to prevent infinite loops
  const [errored, setErrored] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [activeSrc, setActiveSrc] = useState(resolvedSrc ?? fallbackSrc);
  const [usingFallback, setUsingFallback] = useState(!resolvedSrc);

  const needsImg = Boolean(activeSrc && isValidArticleImageUrl(activeSrc) && !errored);

  const handleImageError = useCallback(() => {
    if (!usingFallback && fallbackSrc !== activeSrc) {
      setActiveSrc(fallbackSrc);
      setUsingFallback(true);
      setLoaded(false);
      return;
    }

    setErrored(true);
  }, [activeSrc, fallbackSrc, usingFallback]);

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
            src={activeSrc!}
            alt={resolvedAlt}
            width={1200}
            height={675}
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-out"
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            onError={handleImageError}
            onLoad={() => setLoaded(true)}
            style={{ opacity: loaded ? 1 : 0 }}
          />
        ) : <EditorialImagePlaceholder category={category} />}
      </div>

      {showCredit && (
        <figcaption className="mt-2 text-xs leading-5 text-neutral-500">
          {imageCredit ? `${resolvedAlt} — ${imageCredit}` : resolvedAlt}
        </figcaption>
      )}
    </figure>
  );
}

function EditorialImagePlaceholder({ category }: { category: CategorySlug }) {
  return <div className={`editorial-image-placeholder editorial-image-placeholder--${category}`} role="img" aria-label={`Illustration éditoriale ${getCategoryLabel(category)}`}><img src={`/media/placeholders/${category}.svg`} alt="" aria-hidden="true" /><span>{getCategoryLabel(category)}</span><small>Illustration éditoriale</small></div>;
}

function decodeHtmlEntities(value: string): string {
  if (typeof document === "undefined") {
    return value
      .replace(/&amp;/gi, "&")
      .replace(/&eacute;/gi, "é")
      .replace(/&egrave;/gi, "è")
      .replace(/&agrave;/gi, "à")
      .replace(/&ccedil;/gi, "ç")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'");
  }
  const element = document.createElement("textarea");
  element.innerHTML = value;
  return element.value;
}

const ratioClasses: Record<ArticleImageRatio, string> = {
  hero: "aspect-[16/9] min-h-0 w-full",
  featured: "aspect-[16/10] min-h-0 w-full",
  card: "aspect-[4/3] min-h-0 w-full",
  related: "aspect-[4/3] min-h-0 w-full",
  inline: "aspect-[16/9] min-h-0 w-full",
  thumbnail: "aspect-square min-h-0 w-full",
};
