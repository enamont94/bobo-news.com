"use client";

import { useState } from "react";
import type { ArticleImageRatio } from "@/lib/article-image";
import { hasEditorialImage } from "@/lib/article-image";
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

export function ArticleImage({
  src,
  alt,
  imageKind,
  imageCredit,
  imageSource,
  ratio = "card",
  priority = false,
  className,
  showCredit = false,
}: ArticleImageProps) {
  const resolvedAlt = decodeHtmlEntities(alt);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const displaySrc = hasEditorialImage({ imageUrl: src, imageKind, imageSource }) && src !== failedSrc ? src : null;

  if (!displaySrc) return null;

  return (
    <figure className={cn("m-0", ratio === "hero" && "article-image--hero")}>
      <div
        className={cn(
          "relative flex overflow-hidden bg-white text-neutral-950",
          ratioClasses[ratio],
          className,
        )}
      >
        <img
            src={displaySrc}
            alt={resolvedAlt}
            width={1200}
            height={675}
            decoding="async"
            className={ratio === "hero" ? "block h-auto max-h-[760px] w-full object-contain" : "absolute inset-0 h-full w-full object-cover"}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            onError={() => setFailedSrc(displaySrc)}
          />
      </div>

      {showCredit && (
        <figcaption className="article-image-caption">
          {resolvedAlt}{imageCredit ? ` — ${imageCredit}` : ""}{imageSource && imageSource !== imageCredit ? ` · ${imageSource}` : ""}
        </figcaption>
      )}
    </figure>
  );
}

function decodeHtmlEntities(value: string): string {
  if (typeof document === "undefined") {
    return value
      .replace(/&amp;/gi, "&")
      .replace(/&eacute;/gi, "é")
      .replace(/&egrave;/gi, "è")
      .replace(/&agrave;/gi, "à")
      .replace(/&ccedil;/gi, "ç")
      .replace(/&quot;/gi, String.fromCharCode(34))
      .replace(/&#39;/gi, String.fromCharCode(39));
  }
  const element = document.createElement("textarea");
  element.innerHTML = value;
  return element.value;
}

const ratioClasses: Record<ArticleImageRatio, string> = {
  hero: "min-h-0 w-full",
  featured: "aspect-[16/10] min-h-0 w-full",
  card: "aspect-[4/3] min-h-0 w-full",
  related: "aspect-[4/3] min-h-0 w-full",
  inline: "aspect-[16/9] min-h-0 w-full",
  thumbnail: "aspect-square min-h-0 w-full",
};

