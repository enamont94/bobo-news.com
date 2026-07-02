"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

export function CategoryNav() {
  const pathname = usePathname();

  return (
    <nav id="category-navigation" aria-label="Navigation des rubriques" className="border-y border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-7xl snap-x items-center justify-start gap-1 overflow-x-auto px-[var(--container-pad)] sm:justify-center [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {categories.map((category) => {
          const href = routes.category(category.slug);
          const active = pathname === href;

          return (
            <Link
              key={category.slug}
              href={href}
              className={cn(
                "flex min-h-11 min-w-fit snap-start items-center border-b-2 px-3 text-sm font-semibold text-neutral-900 transition-colors hover:border-neutral-950 sm:h-14 sm:px-4",
                active ? "border-neutral-950" : "border-transparent",
              )}
            >
              {category.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
