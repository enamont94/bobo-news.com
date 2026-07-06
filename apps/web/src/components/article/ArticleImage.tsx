"use client";

import { cn } from "@/lib/utils";
import { getCategoryIllustration } from "@/data/category-images";
import { useState } from "react";

interface ArticleImageProps {
  src?: string;
  alt?: string;
  category?: string;
  /** Graine (ex : slug) pour varier le visuel de fallback entre cartes d'une même page. */
  seed?: string;
  ratio?: "hero" | "card" | "inline" | "related" | "timeline";
  priority?: boolean;
  className?: string;
  useCategoryFallback?: boolean;
  onError?: () => void;
}

export function ArticleImage({
  src,
  alt,
  category = "france",
  seed,
  ratio = "hero",
  className = "",
  onError,
}: ArticleImageProps) {
  // On mémorise la source qui a échoué plutôt que de synchroniser l'état via un effet :
  // le fallback s'affiche si aucune source, ou si la source courante est celle qui a planté.
  const [erroredSrc, setErroredSrc] = useState<string | undefined>(undefined);
  const showFallback = !src || erroredSrc === src;

  const getRatioClasses = () => {
    switch (ratio) {
      case "hero":
        return "aspect-[16/9] w-full overflow-hidden";
      case "card":
        return "aspect-[16/9] w-full min-h-0";
      case "inline":
        return "aspect-square w-full";
      case "related":
        return "aspect-[4/3] w-full";
      case "timeline":
        return "aspect-square w-20 h-20 flex-shrink-0";
      default:
        return "aspect-[16/9] w-full";
    }
  };

  const getImageRadius = () => {
    switch (ratio) {
      case "inline":
        return "rounded-lg";
      case "related":
        return "rounded-md";
      case "timeline":
        return "rounded-lg";
      default:
        return "";
    }
  };

  const categoryFallback = getCategoryIllustration(category, seed ?? alt ?? src);

  if (showFallback) {
    return (
      <div
        className={cn(
          "relative flex items-center justify-center bg-gradient-to-br",
          categoryFallback.className,
          getRatioClasses(),
          className,
        )}
        style={{ backgroundImage: `url("${categoryFallback.imageUrl}")`, backgroundSize: "cover", backgroundPosition: "center" }}
        role="img"
        aria-label={alt || categoryFallback.alt}
      >
        <div className="relative z-10 flex h-full w-full flex-col justify-end p-3 sm:p-4">
          <span className="inline-flex items-center rounded-md bg-white/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-900 shadow-sm">
            {categoryFallback.label}
          </span>
        </div>
        <div className={cn("absolute bottom-0 left-0 h-1.5 w-full", categoryFallback.accent)} />
      </div>
    );
  }

  return (
    <div className={cn("relative", getRatioClasses(), className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt || "Illustration de l'article"}
        className={cn("absolute inset-0 h-full w-full object-cover", getImageRadius())}
        onError={() => {
          setErroredSrc(src);
          onError?.();
        }}
      />
      {ratio !== "timeline" && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" aria-hidden="true" />
      )}
    </div>
  );
}
