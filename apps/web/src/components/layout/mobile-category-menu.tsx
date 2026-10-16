"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useState } from "react";

export function MobileCategoryMenu() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="relative lg:hidden">
      <button
        type="button"
        className="touch-target inline-flex items-center justify-center border border-neutral-200 bg-white"
        aria-label={open ? "Fermer le menu des rubriques" : "Ouvrir le menu des rubriques"}
        aria-expanded={open}
        aria-controls="mobile-category-menu"
        onClick={() => setOpen((current) => !current)}
      >
        {open ? <X aria-hidden="true" className="h-6 w-6" /> : <Menu aria-hidden="true" className="h-6 w-6" />}
      </button>

      {open ? (
        <>
          <div className="fixed inset-0 z-40 bg-black/20" onClick={() => setOpen(false)} aria-hidden="true" />
          <nav
            id="mobile-category-menu"
            aria-label="Rubriques mobiles"
            className="absolute right-0 top-[calc(100%+0.5rem)] z-50 min-w-[220px] border border-neutral-200 bg-white shadow-lg"
          >
            <div className="py-2">
              <Link
                href={routes.actualites}
                className={cn(
                  "flex min-h-12 items-center border-l-[3px] px-4 text-base font-bold text-neutral-900 hover:bg-neutral-50",
                  pathname === routes.actualites ? "border-neutral-950 bg-neutral-50" : "border-transparent",
                )}
                onClick={() => setOpen(false)}
              >
                Actualités
              </Link>
              <Link
                href={routes.podcasts}
                className={cn(
                  "flex min-h-12 items-center border-l-[3px] px-4 text-base font-bold text-blue-700 hover:bg-neutral-50",
                  pathname === routes.podcasts ? "border-blue-700 bg-neutral-50" : "border-transparent",
                )}
                onClick={() => setOpen(false)}
              >
                Podcasts
              </Link>
              {categories.map((category) => {
                const href = routes.category(category.slug);
                const active = pathname === href;

                return (
                  <Link
                    key={category.slug}
                    href={href}
                    className={cn(
                      "flex min-h-12 items-center border-l-[3px] px-4 text-base font-bold text-neutral-900 hover:bg-neutral-50",
                      active ? "border-neutral-950 bg-neutral-50" : "border-transparent",
                    )}
                    onClick={() => setOpen(false)}
                  >
                    {category.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        </>
      ) : null}
    </div>
  );
}
