import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Building2,
  FilePlus2,
  Files,
  GalleryHorizontalEnd,
  Headphones,
  Image as ImageIcon,
  LayoutDashboard,
  Megaphone,
  Gauge,
  MessageCircleHeart,
  Newspaper,
  PenLine,
  Settings,
  Tags,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const adminNavItems: AdminNavItem[] = [
  { href: "/admin", label: "Accueil", icon: LayoutDashboard },
  { href: "/admin/guide", label: "Guide", icon: BookOpen },
  { href: "/admin/pilotage", label: "Pilotage", icon: Sparkles },
  { href: "/admin/mission-control", label: "Mission Control", icon: Gauge },
  { href: "/admin/office", label: "Bureau des agents", icon: Building2 },
  { href: "/admin/editorial", label: "Éditorial", icon: Newspaper },
  { href: "/admin/categories", label: "Catégories", icon: Tags },
  { href: "/admin/articles", label: "Articles", icon: Files },
  { href: "/admin/articles/new", label: "Nouvel article", icon: FilePlus2 },
  { href: "/admin/redaction", label: "Rédaction", icon: PenLine },
  { href: "/admin/redacteurs", label: "Rédacteurs", icon: Users },
  { href: "/admin/podcasts", label: "Podcasts", icon: Headphones },
  { href: "/admin/reseaux", label: "Réseaux sociaux", icon: MessageCircleHeart },
  { href: "/admin/diffusion", label: "Diffusion", icon: Share2 },
  { href: "/admin/media", label: "Médias", icon: GalleryHorizontalEnd },
  { href: "/admin/illustrations", label: "Illustrations IA", icon: ImageIcon },
  { href: "/admin/ads", label: "Publicités", icon: Megaphone },
  { href: "/admin/traffic", label: "Audience", icon: BarChart3 },
  { href: "/admin/settings", label: "Paramètres", icon: Settings },
];

export const adminQuickLinks = [
  { href: "/", label: "Retour au site", icon: ArrowLeft },
];

export function getActiveAdminItem(pathname: string) {
  return adminNavItems
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
