import { Heart } from "lucide-react";
import { CategoryNav } from "./category-nav";
import { MobileCategoryMenu } from "./mobile-category-menu";
import { SearchBox } from "./search-box";
import { TopbarDate } from "./topbar-date";
import { SiteLogo } from "./site-logo";
import { WeatherDisplay } from "./weather-display";
import { HeaderTools } from "./header-tools";
import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header bg-white w-full">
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
            <SiteLogo variant="header" href="/" />
          </div>
          <div className="col-start-3 flex items-center justify-end gap-4 justify-self-end">
            <div className="hidden lg:block"><SearchBox /></div>
            <WeatherDisplay />
            <div className="hidden items-center gap-2 text-sm font-medium text-neutral-900 lg:flex">
              <Heart aria-hidden="true" className="h-5 w-5" />
              <span>Nous aider</span>
            </div>
            <HeaderTools />
            <Link href="/#newsletter" className="header-newsletter-cta">Newsletter</Link>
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
