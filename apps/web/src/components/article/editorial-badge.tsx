import type { EditorialBadge as EditorialBadgeType } from "@/lib/types";
import { cn } from "@/lib/utils";

type EditorialBadgeProps = {
  badge?: EditorialBadgeType;
  compact?: boolean;
};

const badgeStyles: Record<EditorialBadgeType, string> = {
  Nouveau: "border-neutral-300 bg-white text-neutral-800",
  "Mis à jour": "border-neutral-300 bg-neutral-50 text-neutral-800",
  "En direct": "border-red-700 bg-red-700 text-white",
  Analyse: "border-neutral-950 bg-neutral-950 text-white",
  Flash: "border-red-700 bg-white text-red-700",
  Vidéo: "border-neutral-300 bg-neutral-100 text-neutral-900",
};

export function EditorialBadge({ badge, compact = false }: EditorialBadgeProps) {
  if (!badge) {
    return null;
  }

  return (
    <span
      className={cn(
        "inline-flex w-fit items-center border px-2 py-1 text-[var(--text-xs)] font-semibold uppercase leading-none",
        compact ? "px-1.5 py-0.5 text-[0.625rem]" : "",
        badgeStyles[badge],
      )}
    >
      {badge}
    </span>
  );
}
