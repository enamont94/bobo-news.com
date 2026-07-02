import type { AdSlotConfig } from "@/lib/types";

export const adSlots: Record<AdSlotConfig["slot"], AdSlotConfig> = {
  homepage_top: {
    slot: "homepage_top",
    format: "banner",
    label: "Emplacement partenaire",
    active: false,
  },
  homepage_middle: {
    slot: "homepage_middle",
    format: "banner",
    label: "Emplacement partenaire",
    active: false,
  },
  homepage_sidebar: {
    slot: "homepage_sidebar",
    format: "sidebar",
    label: "Emplacement partenaire",
    active: false,
  },
  category_sidebar: {
    slot: "category_sidebar",
    format: "sidebar",
    label: "Emplacement partenaire",
    active: false,
  },
  article_top: {
    slot: "article_top",
    format: "banner",
    label: "Emplacement partenaire",
    active: false,
  },
  article_middle: {
    slot: "article_middle",
    format: "inline",
    label: "Emplacement partenaire",
    active: false,
  },
  article_bottom: {
    slot: "article_bottom",
    format: "banner",
    label: "Emplacement partenaire",
    active: false,
  },
};
