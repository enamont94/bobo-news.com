import { categories } from "@/data/mock-categories";
import type { CategorySlug } from "@/lib/types";

type CategoryBadgeProps = {
  category: CategorySlug;
};

export function CategoryBadge({ category }: CategoryBadgeProps) {
  const label = categories.find((item) => item.slug === category)?.label ?? category;

  return (
    <span className="inline-flex w-fit border border-neutral-950 px-2 py-1 text-[var(--text-xs)] font-semibold uppercase leading-none text-neutral-950">
      {label}
    </span>
  );
}
