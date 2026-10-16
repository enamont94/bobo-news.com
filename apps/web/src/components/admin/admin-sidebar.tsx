"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogOut } from "lucide-react";
import { adminNavItems, adminQuickLinks, getActiveAdminItem } from "@/components/admin/admin-nav";

type AdminSidebarProps = {
  className?: string;
  onNavigate?: () => void;
};

export function AdminNavList({ onNavigate }: AdminSidebarProps) {
  const pathname = usePathname();
  const activeItem = getActiveAdminItem(pathname);

  return (
    <nav className="space-y-1">
      {adminNavItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeItem?.href === item.href;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-neutral-900 text-white"
                : "text-neutral-200 hover:bg-neutral-900 hover:text-white",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}

      <div className="pt-4">
        {adminQuickLinks.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-lg border border-neutral-700 px-3 py-2 text-sm font-medium text-neutral-200 transition-colors hover:bg-neutral-900 hover:text-white"
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <form action="/api/admin-logout" method="post" className="mt-2">
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg border border-neutral-700 px-3 py-2 text-sm font-medium text-neutral-200 transition-colors hover:bg-red-950 hover:text-white"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Déconnexion</span>
          </button>
        </form>
      </div>
    </nav>
  );
}

export function AdminSidebar({ className }: AdminSidebarProps) {
  return (
    <aside
      className={cn(
        "hidden min-h-screen w-72 shrink-0 border-r border-neutral-800 bg-neutral-950 text-white lg:flex lg:flex-col",
        className,
      )}
    >
      <div className="px-5 py-5">
        <Link href="/admin" className="block">
          <span className="block text-lg font-semibold">Bobo News</span>
          <span className="text-sm text-neutral-400">Administration</span>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-6">
        <AdminNavList />
      </div>
    </aside>
  );
}
