import type { AdSlotConfig, AdSlotName } from "@/lib/types";

export const adSlots: Record<AdSlotName, AdSlotConfig> = {
  homepage_top: {
    slot: "homepage_top",
    location: "homepage",
    format: "banner",
    label: "Bobo News x partenaire",
    placeholder: "Emplacement partenaire",
    active: false,
    mediaType: "image",
    altText: "Publicite partenaire",
  },
  homepage_middle: {
    slot: "homepage_middle",
    location: "homepage",
    format: "banner",
    label: "Bobo News x partenaire",
    placeholder: "Emplacement partenaire",
    active: false,
    mediaType: "image",
    altText: "Publicite partenaire",
  },
  homepage_sidebar: {
    slot: "homepage_sidebar",
    location: "homepage",
    format: "sidebar",
    label: "Bobo News x partenaire",
    placeholder: "Emplacement partenaire",
    active: false,
    mediaType: "image",
    altText: "Publicite partenaire",
  },
  category_sidebar: {
    slot: "category_sidebar",
    location: "category",
    format: "sidebar",
    label: "Bobo News x partenaire",
    placeholder: "Emplacement partenaire",
    active: false,
    mediaType: "image",
    altText: "Publicite partenaire",
  },
  article_top: {
    slot: "article_top",
    location: "article",
    format: "banner",
    label: "Bobo News x partenaire",
    placeholder: "Emplacement partenaire",
    active: false,
    mediaType: "image",
    altText: "Publicite partenaire",
  },
  article_middle: {
    slot: "article_middle",
    location: "article",
    format: "inline",
    label: "Bobo News x partenaire",
    placeholder: "Emplacement partenaire",
    active: false,
    mediaType: "image",
    altText: "Publicite partenaire",
  },
  article_bottom: {
    slot: "article_bottom",
    location: "article",
    format: "banner",
    label: "Bobo News x partenaire",
    placeholder: "Emplacement partenaire",
    active: false,
    mediaType: "image",
    altText: "Publicite partenaire",
  },
};

export const adSlotsList = Object.values(adSlots);

export function cloneAdSlots() {
  return adSlotsList.map((slot) => ({ ...slot }));
}
