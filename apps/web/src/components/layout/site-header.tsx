import Image from "next/image";
import Link from "next/link";
import { Cloud, Heart } from "lucide-react";
import { CategoryNav } from "./category-nav";
import { MobileCategoryMenu } from "./mobile-category-menu";
import { SearchBox } from "./search-box";
import { TopbarDate } from "./topbar-date";

export function SiteHeader() {
  return (
    <header className="bg-white w-full">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Aller au contenu
      </a>
      <div className="border-b border-neutral-200">
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-[var(--container-pad)] py-3 sm:gap-4 sm:py-4">
          <p className="hidden text-sm font-medium text-neutral-900 sm:col-start-1 sm:block">
            <TopbarDate />
          </p>
          <div className="col-start-2 flex justify-center">
            <Link href="/" aria-label="Accueil Bobo News">
              <Image src="/logo.svg" alt="Bobo News" width={64} height={64} priority className="h-12 w-auto object-contain" />
            </Link>
          </div>
          <div className="col-start-3 flex items-center justify-end gap-4 justify-self-end">
            <div className="hidden items-center gap-2 text-sm font-medium text-neutral-900 md:flex">
              <Cloud aria-hidden="true" className="h-5 w-5" />
              <span>21°C</span>
            </div>
            <div className="hidden items-center gap-2 text-sm font-medium text-neutral-900 lg:flex">
              <Heart aria-hidden="true" className="h-5 w-5" />
              <span>Nous aider</span>
            </div>
            <MobileCategoryMenu />
          </div>
        </div>
      </div>
      <CategoryNav />
      <div className="border-b border-neutral-200 px-[var(--container-pad)] py-3 lg:hidden">
        <SearchBox />
      </div>
    </header>
  );
}
