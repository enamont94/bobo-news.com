"use client";

import { useState, useCallback } from "react";
import { Building2, Cpu, FlaskConical, Globe2, Landmark, Palette, Trophy } from "lucide-react";
import {
  normalizeArticleImageKind,
  isValidArticleImageUrl,
  type ArticleImageRatio,
} from "@/lib/article-image";
import type { ArticleImageKind, CategorySlug } from "@/lib/types";
import { cn } from "@/lib/utils";
import { getLocalEditorialImage } from "@/lib/article-image-resolver";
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
  const fallbackSrc = localEditorialImage?.imageUrl;

  // Track errored URLs to prevent infinite loops
  const [errored, setErrored] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [activeSrc, setActiveSrc] = useState(resolvedSrc);

  const needsImg = Boolean(activeSrc && (isValidArticleImageUrl(activeSrc) || activeSrc.startsWith("data:image/svg+xml")) && !errored);

  const handleImageError = useCallback(() => {
    if (fallbackSrc && activeSrc !== fallbackSrc && isValidArticleImageUrl(fallbackSrc)) {
      setActiveSrc(fallbackSrc);
      setLoaded(false);
      return;
    }
    setErrored(true);
  }, [activeSrc, fallbackSrc]);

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
  const Icon = categoryIcon[category];
  return <div className={`editorial-image-placeholder editorial-image-placeholder--${category}`} role="img" aria-label={`Illustration éditoriale ${getCategoryLabel(category)}`}><div className="editorial-image-placeholder__glow" aria-hidden="true" /><Icon className="editorial-image-placeholder__icon" aria-hidden="true" /><span>{getCategoryLabel(category)}</span><small>Illustration éditoriale</small></div>;
}

const categoryIcon: Record<CategorySlug, typeof Globe2> = { france: Landmark, international: Globe2, tech: Cpu, sport: Trophy, politique: Building2, science: FlaskConical, culture: Palette };

const ratioClasses: Record<ArticleImageRatio, string> = {
  hero: "aspect-[16/9] min-h-0 w-full",
  featured: "aspect-[16/10] min-h-0 w-full",
  card: "aspect-[4/3] min-h-0 w-full",
  related: "aspect-[4/3] min-h-0 w-full",
  inline: "aspect-[16/9] min-h-0 w-full",
  thumbnail: "aspect-square min-h-0 w-full",
};
