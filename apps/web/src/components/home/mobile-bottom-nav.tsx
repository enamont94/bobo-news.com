import Link from "next/link";
import { Home, Search, Menu } from "lucide-react";

export function MobileBottomNav() {
  return <nav className="mobile-bottom-nav lg:hidden" aria-label="Navigation mobile"><Link href="/" aria-label="Accueil"><Home className="h-5 w-5" aria-hidden="true" /><span>Accueil</span></Link><Link href="/search" aria-label="Rechercher"><Search className="h-5 w-5" aria-hidden="true" /><span>Recherche</span></Link><Link href="/actualites?sort=popular" aria-label="Tendances"><TrendingIcon /><span>Tendances</span></Link><Link href="/actualites" aria-label="Rubriques"><Menu className="h-5 w-5" aria-hidden="true" /><span>Rubriques</span></Link></nav>;
}

function TrendingIcon() { return <span className="text-lg leading-none" aria-hidden="true">↗</span>; }
