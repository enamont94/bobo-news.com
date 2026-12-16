"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Headphones, Menu, Search, Video, X } from "lucide-react";
import { useEffect, useState } from "react";
import { headerCategories as categories } from "@/data/mock-categories";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { FollowLinks } from "@/components/social/follow-links";
import type { SocialAccount } from "@/lib/social";

/**
 * Menu mobile plein écran : recherche, rubriques en grandes cibles tactiles
 * et accès aux podcasts. Se ferme à la navigation et avec Échap.
 */
export function MobileCategoryMenu({ socialAccounts }: { socialAccounts?: SocialAccount[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  const links = [{ href: routes.actualites, label: "Actualités" }, ...categories.map((category) => ({ href: routes.category(category.slug), label: category.label }))];

  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="touch-target inline-flex h-11 w-11 items-center justify-center border border-neutral-200 bg-white"
        aria-label="Ouvrir le menu"
        aria-expanded={open}
        aria-controls="mobile-category-menu"
        onClick={() => setOpen(true)}
      >
        <Menu aria-hidden="true" className="h-6 w-6" />
      </button>

      {open ? (
        <div id="mobile-category-menu" className="mobile-menu" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="mobile-menu__top">
            <p className="mobile-menu__title">Menu</p>
            <button type="button" className="mobile-menu__close" aria-label="Fermer le menu" onClick={close}>
              <X aria-hidden="true" className="h-6 w-6" />
            </button>
          </div>

          <form action="/search" role="search" className="mobile-menu__search" onSubmit={close}>
            <label className="sr-only" htmlFor="mobile-menu-search">
              Rechercher
            </label>
            <Search aria-hidden="true" className="h-5 w-5 text-neutral-500" />
            <input id="mobile-menu-search" name="q" type="search" placeholder="Rechercher un sujet…" autoComplete="off" enterKeyHint="search" />
          </form>

          <Link href="/reportages" className="mobile-menu__podcasts" onClick={close}>
            <span className="mobile-menu__podcasts-icon">
              <Video aria-hidden="true" className="h-5 w-5" />
            </span>
            <span>
              <strong>Nos reportages</strong>
              <small>Bobo News × Bobo Productions</small>
            </span>
            <ChevronRight aria-hidden="true" className="ml-auto h-5 w-5" />
          </Link>
          <Link href={routes.podcasts} className="mobile-menu__podcasts" onClick={close}>
            <span className="mobile-menu__podcasts-icon">
              <Headphones aria-hidden="true" className="h-5 w-5" />
            </span>
            <span>
              <strong>Nos podcasts</strong>
              <small>Actu Clap, Long Format, Bobo Prod…</small>
            </span>
            <ChevronRight aria-hidden="true" className="ml-auto h-5 w-5" />
          </Link>

          <nav aria-label="Rubriques" className="mobile-menu__links">
            {links.map((link) => {
              const active = pathname === link.href;
              return (
                <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={cn("mobile-menu__link", active && "is-active")} onClick={close}>
                  {link.label}
                  <ChevronRight aria-hidden="true" className="h-5 w-5" />
                </Link>
              );
            })}
          </nav>

          <div className="mobile-menu__follow"><FollowLinks title="Suivez Bobo News" accounts={socialAccounts} /></div>
        </div>
      ) : null}
    </div>
  );
}
