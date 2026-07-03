import { cn } from "@/lib/utils";
import type { CategorySlug } from "@/lib/types";

type ImagePlaceholderProps = {
  label?: string;
  className?: string;
  category?: CategorySlug;
  src?: string;
};

const fallbackStyles: Record<CategorySlug, { label: string; className: string; accent: string }> = {
  france: {
    label: "France",
    className: "from-slate-100 via-white to-blue-100",
    accent: "bg-blue-900",
  },
  international: {
    label: "International",
    className: "from-cyan-50 via-white to-emerald-100",
    accent: "bg-emerald-700",
  },
  tech: {
    label: "Tech",
    className: "from-neutral-100 via-sky-50 to-violet-100",
    accent: "bg-violet-700",
  },
  sport: {
    label: "Sport",
    className: "from-lime-50 via-white to-emerald-100",
    accent: "bg-emerald-800",
  },
  politique: {
    label: "Politique",
    className: "from-stone-100 via-white to-red-100",
    accent: "bg-red-800",
  },
  science: {
    label: "Science",
    className: "from-indigo-50 via-white to-cyan-100",
    accent: "bg-indigo-800",
  },
  culture: {
    label: "Culture",
    className: "from-rose-50 via-white to-amber-100",
    accent: "bg-amber-700",
  },
};

export function ImagePlaceholder({ label = "Image", className, category = "france", src }: ImagePlaceholderProps) {
  const fallback = fallbackStyles[category];

  return (
    <div
      className={cn(
        "relative flex min-h-32 overflow-hidden border border-neutral-200 bg-gradient-to-br text-neutral-950",
        src ? "bg-neutral-100 bg-cover bg-center" : fallback.className,
        className,
      )}
      style={src ? { backgroundImage: `url(${src})` } : undefined}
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
