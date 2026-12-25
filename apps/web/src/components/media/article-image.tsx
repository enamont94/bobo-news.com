"use client";

import { useState } from "react";
import type { ArticleImageRatio } from "@/lib/article-image";
import { isBrandedVisualUrl, isValidArticleImageUrl } from "@/lib/article-image";
import { generatedSrcSet } from "@/lib/generated-image";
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
  showCredit?: boolean;
  /** Acceptés pour les appels existants ; ils ne choisissent plus d'image de remplacement. */
  id?: string;
  slug?: string;
  title?: string;
  tags?: string[];
  sourceName?: string;
};

export function ArticleImage({
  src,
  alt,
  category,
  imageCredit,
  ratio = "card",
  priority = false,
  className,
  showCredit = false, // crédit affiché seulement sur la page article (licences CC BY)
}: ArticleImageProps) {
  const resolvedAlt = decodeHtmlEntities(alt);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Image absente ou illisible : emplacement neutre, jamais une photo de la rubrique.
  const displaySrc = normalizeDisplayImage(src !== failedSrc ? src : undefined);
  const srcSet = generatedSrcSet(displaySrc);
  // Visuel signé : affiché en entier (logo et rubrique toujours visibles), les
  // marges éventuelles du cadre étant comblées par la même image floutée.
  const branded = isBrandedVisualUrl(displaySrc);

  return (
    <figure className="m-0 select-none">
      <div
        className={cn(
          "relative flex overflow-hidden bg-white text-neutral-950",
          ratioClasses[ratio],
          className,
        )}
      >
        {displaySrc && branded ? (
          <img src={displaySrc} srcSet={srcSet} sizes={srcSet && "240px"} alt="" aria-hidden="true" decoding="async" loading={priority ? "eager" : "lazy"} className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-xl" />
        ) : null}
        {displaySrc ? (
          <img
            src={displaySrc}
            srcSet={srcSet}
            sizes={srcSet && ratioSizes[ratio]}
            alt={resolvedAlt}
            width={1200}
            height={675}
            decoding="async"
            className={cn("absolute inset-0 h-full w-full", branded ? "object-contain" : "object-cover")}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            onError={() => setFailedSrc(src ?? null)}
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between border-y border-neutral-200 bg-neutral-50 p-5 text-neutral-950 sm:p-7" aria-label={`Article de la rubrique ${getCategoryLabel(category)}`}>
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">{getCategoryLabel(category)}</span>
            <span className="max-w-xs text-lg font-semibold leading-tight sm:text-2xl">{resolvedAlt}</span>
            <span className="text-xs uppercase tracking-[0.14em] text-neutral-500">Visuel indisponible</span>
          </div>
        )}
      </div>

      {showCredit && displaySrc && imageCredit && (
        <figcaption className="mt-2 break-words text-xs leading-5 text-neutral-500">
          {imageCredit ? imageCredit.split(/(https?:\/\/[^\s]+)/g).map((part, index) => /^https?:\/\//.test(part) ? <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="underline">{part.includes("creativecommons.org/") ? "Licence" : "Source"}</a> : part) : resolvedAlt}
        </figcaption>
      )}
    </figure>
  );
}

function normalizeDisplayImage(value?: string) {
  if (!value || !isValidArticleImageUrl(value) || /\/media\/photos\//i.test(value)) return null;
  return value;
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
  hero: "aspect-[16/9] min-h-0 w-full",
  featured: "aspect-[16/9] min-h-0 w-full",
  card: "aspect-[16/9] min-h-0 w-full",
  related: "aspect-[16/9] min-h-0 w-full",
  inline: "aspect-[16/9] min-h-0 w-full",
  thumbnail: "aspect-square min-h-0 w-full",
};

/** Largeur d'affichage par emplacement (images à plusieurs tailles). */
const ratioSizes: Record<ArticleImageRatio, string> = {
  hero: "(max-width: 1280px) 100vw, 1280px",
  featured: "(max-width: 1024px) 100vw, 800px",
  card: "(max-width: 640px) 100vw, 420px",
  related: "(max-width: 640px) 100vw, 420px",
  inline: "(max-width: 1024px) 100vw, 800px",
  thumbnail: "160px",
};
