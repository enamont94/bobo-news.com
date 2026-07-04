import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  FilePlus2,
  Files,
  GalleryHorizontalEnd,
  LayoutDashboard,
  Megaphone,
  Newspaper,
  Settings,
} from "lucide-react";

const navItems = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/editorial", label: "Editorial", icon: Newspaper },
  { href: "/admin/articles", label: "Articles", icon: Files },
  { href: "/admin/articles/new", label: "Nouvel article", icon: FilePlus2 },
  { href: "/admin/media", label: "Médias", icon: GalleryHorizontalEnd },
  { href: "/admin/ads", label: "Publicités", icon: Megaphone },
  { href: "/admin/traffic", label: "Traffic", icon: BarChart3 },
  { href: "/admin/settings", label: "Paramètres", icon: Settings },
];

export function AdminSidebar() {
  return (
    <aside className="border-b border-neutral-200 bg-neutral-950 text-white lg:min-h-screen lg:w-72 lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-4 px-5 py-5 lg:block">
        <Link href="/admin" className="block">
          <span className="block text-lg font-semibold">Bobo News</span>
          <span className="text-sm text-neutral-400">Administration</span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-2 border border-neutral-700 px-3 py-2 text-sm font-medium text-neutral-200 lg:hidden"
        >
          <ArrowLeft className="h-4 w-4" />
          Site
        </Link>
      </div>
      <nav className="flex gap-2 overflow-x-auto px-5 pb-5 lg:block lg:space-y-1 lg:overflow-visible">
        {navItems.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex shrink-0 items-center gap-3 px-3 py-2 text-sm font-medium text-neutral-200 hover:bg-neutral-900 hover:text-white lg:flex"
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
        <Link
          href="/"
          className="mt-6 hidden items-center gap-3 border border-neutral-700 px-3 py-2 text-sm font-medium text-neutral-200 hover:bg-neutral-900 lg:flex"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Retour au site
        </Link>
      </nav>
    </aside>
  );
}
