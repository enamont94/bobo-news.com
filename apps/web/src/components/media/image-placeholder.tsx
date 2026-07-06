"use client";

import { useMemo, useState } from "react";
import { getCategoryIllustration } from "@/data/category-images";
import type { CategorySlug } from "@/lib/types";
import { cn } from "@/lib/utils";

type ImagePlaceholderProps = {
  label?: string;
  className?: string;
  category?: CategorySlug;
  /** Graine (ex : slug) pour varier le visuel entre plusieurs cartes. */
  seed?: string;
  src?: string;
};

export function ImagePlaceholder({ label = "Image", className, category = "france", seed, src }: ImagePlaceholderProps) {
  const fallback = useMemo(() => getCategoryIllustration(category, seed), [category, seed]);
  const resolvedSrc = useMemo(() => getSafeImageSource(src), [src]);
  const [imageSrc, setImageSrc] = useState<string | undefined>(resolvedSrc);

  const showFallback = !imageSrc;

  return (
    <div
      className={cn(
        "relative flex min-h-32 overflow-hidden border border-neutral-200 bg-gradient-to-br text-neutral-950",
        showFallback ? cn(fallback.className, "bg-cover bg-center") : "bg-neutral-100",
        className,
      )}
      style={showFallback ? { backgroundImage: `url("${fallback.imageUrl}")` } : undefined}
      role="img"
      aria-label={label}
    >
      {showFallback ? (
        <>
          <div className="absolute inset-x-0 top-0 h-px bg-white/80" />
          <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full border border-white/70 bg-white/30" />
          <div className="absolute -bottom-10 left-6 h-32 w-32 rounded-full border border-white/70 bg-white/25" />
          <div className={cn("absolute bottom-0 left-0 h-1.5 w-full", fallback.accent)} />
          <div className="relative z-10 flex h-full w-full items-end p-3 sm:p-4">
            <span className="bg-white/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-900 shadow-sm">
              {fallback.label}
            </span>
          </div>
        </>
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageSrc}
            alt={label}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            onError={() => setImageSrc(undefined)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" aria-hidden="true" />
        </>
      )}
    </div>
  );
}

function getSafeImageSource(src?: string) {
  if (!src) {
    return undefined;
  }

  if (src.startsWith("data:image/")) {
    return src;
  }

  if (src.startsWith("https://") || src.startsWith("/")) {
    return src;
  }

  return undefined;
}
