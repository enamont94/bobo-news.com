import { adSlotsList } from "@/data/ad-slots";
import { DAILY_CATEGORY_QUOTA, DAILY_TOTAL_TARGET } from "@/lib/editorial-quota";
import type { AdSlotConfig, CategorySlug } from "@/lib/types";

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
  dailyTotalTarget: number;
  dailyCategoryQuota: Record<CategorySlug, number>;
  assistantEnabledOnArticles: boolean;
  rssEnabled: boolean;
  scoringEnabled: boolean;
};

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

export const adminAdSlots: AdSlotConfig[] = adSlotsList.map((slot) => ({ ...slot }));

export const adminSettings: AdminSettings = {
  siteName: "Bobo News",
  description: "Média généraliste d'actualité en continu, sobre, fiable et hiérarchisé.",
  autoPublishThreshold: 80,
  dailyTotalTarget: DAILY_TOTAL_TARGET,
  dailyCategoryQuota: DAILY_CATEGORY_QUOTA,
  assistantEnabledOnArticles: true,
  rssEnabled: false,
  scoringEnabled: false,
};
