import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  BarChart3,
  FilePlus2,
  Files,
  GalleryHorizontalEnd,
  Headphones,
  LayoutDashboard,
  Megaphone,
  Newspaper,
  PenLine,
  Settings,
  Share2,
} from "lucide-react";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const adminNavItems: AdminNavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/editorial", label: "Editorial", icon: Newspaper },
  { href: "/admin/articles", label: "Articles", icon: Files },
  { href: "/admin/articles/new", label: "Nouvel article", icon: FilePlus2 },
  { href: "/admin/redaction", label: "Rédaction", icon: PenLine },
  { href: "/admin/podcasts", label: "Podcasts", icon: Headphones },
  { href: "/admin/diffusion", label: "Diffusion", icon: Share2 },
  { href: "/admin/media", label: "Medias", icon: GalleryHorizontalEnd },
  { href: "/admin/ads", label: "Publicites", icon: Megaphone },
  { href: "/admin/traffic", label: "Traffic", icon: BarChart3 },
  { href: "/admin/settings", label: "Parametres", icon: Settings },
];

export const adminQuickLinks = [
  { href: "/", label: "Retour au site", icon: ArrowLeft },
];

export function getActiveAdminItem(pathname: string) {
  return adminNavItems
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
