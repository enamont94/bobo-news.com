import Image from "next/image";
import Link from "next/link";
import { Cloud, Heart, Menu, UserRound } from "lucide-react";
import { CategoryNav } from "./category-nav";
import { SearchBox } from "./search-box";

export function SiteHeader() {
  return (
    <header className="bg-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Aller au contenu
      </a>
      <div className="border-b border-neutral-200">
        <div className="mx-auto grid max-w-7xl grid-cols-3 items-center gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <p className="hidden text-sm font-medium text-neutral-900 sm:block">Paris, 2 juillet 2026</p>
          <div className="flex justify-start sm:justify-center">
            <Link href="/" aria-label="Accueil Bobo News">
              <Image src="/logo.svg" alt="Bobo News" width={76} height={80} priority className="h-16 w-auto" />
            </Link>
          </div>
          <div className="flex items-center justify-end gap-4">
            <div className="hidden items-center gap-2 text-sm font-medium text-neutral-900 md:flex">
              <Cloud aria-hidden="true" className="h-5 w-5" />
              <span>21°C</span>
            </div>
            <div className="hidden items-center gap-2 text-sm font-medium text-neutral-900 lg:flex">
              <UserRound aria-hidden="true" className="h-5 w-5" />
              <span>Se connecter</span>
            </div>
            <div className="hidden items-center gap-2 text-sm font-medium text-neutral-900 lg:flex">
              <Heart aria-hidden="true" className="h-5 w-5" />
              <span>Nous aider</span>
            </div>
            <div className="hidden lg:block">
              <SearchBox />
            </div>
            <button
              className="inline-flex h-11 w-11 items-center justify-center border border-neutral-200 lg:hidden"
              aria-label="Ouvrir le menu"
            >
              <Menu aria-hidden="true" className="h-6 w-6" />
            </button>
          </div>
        </div>
      </div>
      <CategoryNav />
      <div className="border-b border-neutral-200 px-4 py-3 lg:hidden">
        <SearchBox />
      </div>
    </header>
  );
}
