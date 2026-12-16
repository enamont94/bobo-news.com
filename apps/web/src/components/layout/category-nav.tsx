"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Headphones, Video } from "lucide-react";
import { headerCategories as categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

export function CategoryNav() {
  const pathname = usePathname();

  return (
    <nav id="category-navigation" aria-label="Navigation des rubriques" className="bn-glass-bar hidden border-y border-neutral-200 bg-white lg:block">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-1 px-[var(--container-pad)]">
        <Link
          href={routes.actualites}
          className={cn(
            "flex h-16 min-w-fit items-center border-b-[3px] px-3 text-sm font-bold tracking-tight text-neutral-900 transition-colors hover:border-neutral-950 hover:text-blue-700",
            pathname === routes.actualites ? "border-neutral-950" : "border-transparent",
          )}
        >
          Actualités
        </Link>
        {categories.map((category) => {
          const href = routes.category(category.slug);
          const active = pathname === href;

          return (
            <Link
              key={category.slug}
              href={href}
              className={cn(
                "flex h-16 min-w-fit items-center border-b-[3px] px-3 text-sm font-bold tracking-tight text-neutral-900 transition-colors hover:border-neutral-950 hover:text-blue-700",
                active ? "border-neutral-950" : "border-transparent",
              )}
            >
              {category.label}
            </Link>
          );
        })}
        <Link
          href="/reportages"
          aria-current={pathname === "/reportages" ? "page" : undefined}
          className={cn(
            "ml-2 flex h-10 min-w-fit items-center gap-2 rounded-full bg-[#0b2f8a] px-3 text-sm font-bold text-white transition-colors hover:bg-blue-700",
            pathname === "/reportages" && "bg-blue-700",
          )}
        >
          <Video aria-hidden="true" className="h-4 w-4" />
          Reportages
        </Link>
        <Link
          href={routes.podcasts}
          aria-current={pathname === routes.podcasts ? "page" : undefined}
          className={cn(
            "ml-2 flex h-10 min-w-fit items-center gap-2 rounded-full bg-[#0b2f8a] px-3 text-sm font-bold text-white transition-colors hover:bg-blue-700",
            pathname === routes.podcasts && "bg-blue-700",
          )}
        >
          <Headphones aria-hidden="true" className="h-4 w-4" />
          Podcasts
        </Link>
      </div>
    </nav>
  );
}
