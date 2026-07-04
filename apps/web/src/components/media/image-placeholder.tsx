import { categoryImages } from "@/data/category-images";
import type { CategorySlug } from "@/lib/types";
import { cn } from "@/lib/utils";

type ImagePlaceholderProps = {
  label?: string;
  className?: string;
  category?: CategorySlug;
  src?: string;
};

export function ImagePlaceholder({ label = "Image", className, category = "france", src }: ImagePlaceholderProps) {
  const fallback = categoryImages[category];
  const backgroundImage = src ?? fallback.imageUrl;

  return (
    <div
      className={cn(
        "relative flex min-h-32 overflow-hidden border border-neutral-200 bg-gradient-to-br text-neutral-950",
        src ? "bg-neutral-100 bg-cover bg-center" : cn(fallback.className, "bg-cover bg-center"),
        className,
      )}
      style={{ backgroundImage: `url("${backgroundImage}")` }}
      role="img"
      aria-label={label}
    >
      {!src ? (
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
        <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" aria-hidden="true" />
      )}
    </div>
  );
}
