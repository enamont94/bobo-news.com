"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, Files, GalleryHorizontalEnd, LayoutDashboard, Menu, Newspaper, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { AdminNavList, AdminSidebar } from "@/components/admin/admin-sidebar";
import { getActiveAdminItem } from "@/components/admin/admin-nav";
import { AdminTour } from "@/components/onboarding/tours";
import { cn } from "@/lib/utils";

const MOBILE_TABS = [
  { href: "/admin", label: "Accueil", icon: LayoutDashboard },
  { href: "/admin/editorial", label: "Éditorial", icon: Newspaper },
  { href: "/admin/articles", label: "Articles", icon: Files },
  { href: "/admin/media", label: "Médias", icon: GalleryHorizontalEnd },
  { href: "/admin/traffic", label: "Audience", icon: BarChart3 },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpenForPath, setMobileMenuOpenForPath] = useState<string | null>(null);
  const pathname = usePathname();
  const activeItem = getActiveAdminItem(pathname);
  const mobileMenuOpen = mobileMenuOpenForPath === pathname;

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpenForPath(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const currentSection = activeItem?.label ?? "Admin";

  return (
    <div className="min-h-[100dvh] bg-neutral-50 text-neutral-950 lg:flex">
      <AdminSidebar />
      <AdminTour />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 admin-glass border-b border-neutral-200 bg-neutral-50/95 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpenForPath(pathname)}
              aria-haspopup="dialog"
              aria-expanded={mobileMenuOpen}
              aria-controls="admin-mobile-drawer"
              aria-label="Ouvrir le menu"
              className="touch-target inline-flex h-11 w-11 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-900"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <Link href="/admin" className="min-w-0 truncate text-center">
              <span className="block text-sm font-semibold text-neutral-950">Bobo News</span>
              <span className="block truncate text-xs text-neutral-500">{currentSection}</span>
            </Link>

            <Link
              href="/"
              className="touch-target inline-flex h-11 items-center rounded-lg border border-neutral-200 bg-white px-3 text-sm font-medium text-neutral-700"
            >
              Site
            </Link>
          </div>
        </header>

        <main className="admin-main min-w-0 flex-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:min-h-0 lg:px-10 lg:py-8">{children}</main>

        {/* Barre d'onglets mobile : les sections les plus utilisées à portée de pouce. */}
        <nav aria-label="Navigation rapide" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 admin-glass border-t border-neutral-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeItem?.href === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium", active ? "text-neutral-950" : "text-neutral-500")}
              >
                <Icon className={cn("h-5 w-5", active && "stroke-[2.4]")} aria-hidden="true" />
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div
        className={cn(
          "fixed inset-0 z-50 lg:hidden",
          mobileMenuOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!mobileMenuOpen}
      >
        <button
          type="button"
          tabIndex={mobileMenuOpen ? 0 : -1}
          aria-label="Fermer le menu"
          className={cn(
            "absolute inset-0 bg-neutral-950/45 transition-opacity",
            mobileMenuOpen ? "opacity-100" : "opacity-0",
          )}
          onClick={() => setMobileMenuOpenForPath(null)}
        />

        <aside
          id="admin-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation admin"
          className={cn(
            "absolute inset-y-0 left-0 flex h-full w-[min(88vw,20rem)] max-w-full flex-col border-r border-neutral-800 bg-neutral-950 text-white shadow-2xl transition-transform duration-300 ease-out",
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex items-center justify-between gap-4 px-5 py-5">
            <Link href="/admin" className="block" onClick={() => setMobileMenuOpenForPath(null)}>
              <span className="block text-lg font-semibold">Bobo News</span>
              <span className="text-sm text-neutral-400">Administration</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpenForPath(null)}
              className="touch-target inline-flex items-center justify-center rounded-lg border border-neutral-700 p-2 text-neutral-200"
              aria-label="Fermer le menu"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
            <AdminNavList onNavigate={() => setMobileMenuOpenForPath(null)} />
          </div>
        </aside>
      </div>
    </div>
  );
}
