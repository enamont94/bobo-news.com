import type { CategorySlug } from "@/lib/types";
import { ArticleImage } from "@/components/media/article-image";

type ImagePlaceholderProps = {
  label?: string;
  className?: string;
  category?: CategorySlug;
  /** Graine (ex : slug) pour varier le visuel entre plusieurs cartes. */
  seed?: string;
  src?: string;
};

export function ImagePlaceholder({ label = "Image", className, category = "france", seed, src }: ImagePlaceholderProps) {
  return (
    <ArticleImage
      src={src}
      alt={label}
      category={category}
      imageKind={src ? "source" : "fallback"}
      ratio="inline"
      id={seed}
      slug={seed}
      title={label}
      className={className}
    />
  );
}
