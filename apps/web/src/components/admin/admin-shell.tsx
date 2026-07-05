"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { AdminNavList, AdminSidebar } from "@/components/admin/admin-sidebar";
import { getActiveAdminItem } from "@/components/admin/admin-nav";
import { cn } from "@/lib/utils";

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

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-neutral-200 bg-neutral-50/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpenForPath(pathname)}
              aria-haspopup="dialog"
              aria-expanded={mobileMenuOpen}
              aria-controls="admin-mobile-drawer"
              className="touch-target inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium text-neutral-900 shadow-sm"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              Menu
            </button>

            <Link href="/admin" className="min-w-0 truncate text-sm font-semibold uppercase tracking-[0.2em] text-neutral-900">
              Bobo News
            </Link>

            <Link
              href="/"
              className="touch-target inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-neutral-700 shadow-sm"
            >
              Site
            </Link>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="truncate text-xs font-medium uppercase tracking-[0.24em] text-neutral-500">
              {currentSection}
            </p>
            <p className="hidden text-xs text-neutral-500 sm:block">Glisse verticalement pour lire</p>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8 lg:min-h-0">{children}</main>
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
