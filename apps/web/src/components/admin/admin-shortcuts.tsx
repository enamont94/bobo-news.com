import Link from "next/link";
import { FilePlus2, Files, GalleryHorizontalEnd, Megaphone, Settings } from "lucide-react";

const shortcuts = [
  { href: "/admin/articles/new", label: "Nouvel article", icon: FilePlus2 },
  { href: "/admin/articles", label: "Voir les articles", icon: Files },
  { href: "/admin/media", label: "Médias", icon: GalleryHorizontalEnd },
  { href: "/admin/ads", label: "Publicités", icon: Megaphone },
  { href: "/admin/settings", label: "Paramètres", icon: Settings },
];

export function AdminShortcuts() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {shortcuts.map((shortcut) => {
        const Icon = shortcut.icon;

        return (
          <Link
            key={shortcut.href}
            href={shortcut.href}
            className="flex min-h-20 items-center gap-3 border border-neutral-200 bg-white p-4 text-sm font-semibold text-neutral-950 hover:border-neutral-400"
          >
            <span className="flex h-10 w-10 items-center justify-center bg-neutral-100">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            {shortcut.label}
          </Link>
        );
      })}
    </div>
  );
}
