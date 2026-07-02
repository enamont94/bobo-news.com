import { adSlots } from "@/data/mock-ads";
import { articles } from "@/data/mock-articles";
import type { AdSlotConfig } from "@/lib/types";

export type AdminMedia = {
  id: string;
  title: string;
  type: "image" | "video";
  url: string;
  alt: string;
  linkedArticleSlug?: string;
  uploadedAt: string;
};

export type AdminSettings = {
  siteName: string;
  description: string;
  autoPublishThreshold: number;
  dailyArticleTarget: number;
  assistantEnabledOnArticles: boolean;
  rssEnabled: boolean;
  scoringEnabled: boolean;
};

export const adminArticles = articles.map((article, index) => ({
  ...article,
  seoTitle: article.seoTitle ?? `${article.title} - Bobo News`,
  seoDescription: article.seoDescription ?? article.excerpt,
  status:
    index === 10
      ? "draft"
      : index === 11
        ? "scheduled"
        : article.status,
}));

export const adminMedia: AdminMedia[] = [
  {
    id: "media-001",
    title: "Sommet international",
    type: "image",
    url: "/media/sommet-international.jpg",
    alt: "Salle de sommet international avec drapeaux",
    linkedArticleSlug: "otan-hausse-depenses-defense",
    uploadedAt: "2026-07-02T10:10:00+02:00",
  },
  {
    id: "media-002",
    title: "Chaleur en ville",
    type: "image",
    url: "/media/canicule-ville.jpg",
    alt: "Rue française sous forte chaleur",
    linkedArticleSlug: "canicule-regions-francaises-surveillance",
    uploadedAt: "2026-07-02T08:30:00+02:00",
  },
  {
    id: "media-003",
    title: "Plateau vidéo culture",
    type: "video",
    url: "/media/culture-format-video.mp4",
    alt: "Format vidéo éditorial consacré à la culture",
    linkedArticleSlug: "festival-avignon-edition-2026",
    uploadedAt: "2026-07-01T18:45:00+02:00",
  },
  {
    id: "media-004",
    title: "Serveurs et données",
    type: "image",
    url: "/media/serveurs-donnees.jpg",
    alt: "Serveurs et écrans de données",
    linkedArticleSlug: "ia-methode-textes-longs",
    uploadedAt: "2026-07-01T16:20:00+02:00",
  },
];

export const adminAdSlots: AdSlotConfig[] = Object.values(adSlots);

export const adminSettings: AdminSettings = {
  siteName: "Bobo News",
  description: "Média généraliste d'actualité en continu, sobre, fiable et hiérarchisé.",
  autoPublishThreshold: 80,
  dailyArticleTarget: 15,
  assistantEnabledOnArticles: true,
  rssEnabled: false,
  scoringEnabled: false,
};
