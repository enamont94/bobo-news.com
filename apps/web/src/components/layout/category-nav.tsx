"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

export function CategoryNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navigation des rubriques" className="border-y border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
        {categories.map((category) => {
          const href = routes.category(category.slug);
          const active = pathname === href;

          return (
            <Link
              key={category.slug}
              href={href}
              className={cn(
                "flex h-14 min-w-fit items-center border-b-2 px-4 text-sm font-semibold text-neutral-900 transition-colors hover:border-neutral-950",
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
