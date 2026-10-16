"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Headphones, Home, LayoutGrid, Search } from "lucide-react";
import { routes } from "@/lib/routes";

const ITEMS = [
  { href: routes.home, label: "Accueil", icon: Home, match: (path: string) => path === "/" },
  { href: routes.actualites, label: "Actualités", icon: LayoutGrid, match: (path: string) => path.startsWith("/actualites") || path.startsWith("/articles") },
  { href: routes.podcasts, label: "Podcasts", icon: Headphones, match: (path: string) => path.startsWith("/podcasts") },
  { href: routes.search, label: "Recherche", icon: Search, match: (path: string) => path.startsWith("/search") },
];

/** Barre de navigation fixe en bas d'écran, sur toutes les pages publiques (mobile uniquement). */
export function MobileBottomNav() {
  const pathname = usePathname() ?? "/";

  return (
    <nav className="mobile-bottom-nav lg:hidden" aria-label="Navigation mobile">
      {ITEMS.map(({ href, label, icon: Icon, match }) => {
        const active = match(pathname);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={active ? "is-active" : undefined}>
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
