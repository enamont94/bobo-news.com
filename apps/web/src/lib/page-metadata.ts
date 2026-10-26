import type { Metadata } from "next";

export const SITE_URL = "https://bobo-news.com";
export const SITE_NAME = "Bobo News";

type PageMetadataInput = {
  /** Nom de la page, sans la marque (ex. « Nos podcasts »). */
  title: string;
  description: string;
  /** Chemin canonique de la page (ex. « /podcasts »). */
  path: string;
  /** Petit libellé au-dessus du titre sur l'image de partage (rubrique, section). */
  kicker?: string;
  accent?: string;
  /** Image de partage spécifique ; sinon une image PNG est générée au nom de la page. */
  image?: { url: string; alt?: string; width?: number; height?: number };
  type?: "website" | "article";
  noIndex?: boolean;
};

/** URL de l'image de partage générée (PNG 1200×630) pour un titre donné. */
export function shareImageUrl(title: string, kicker?: string, accent?: string, format?: "story" | "square") {
  const params = new URLSearchParams({ title });
  if (kicker) params.set("kicker", kicker);
  if (accent) params.set("accent", accent);
  if (format) params.set("format", format);
  return `/partage/image?${params.toString()}`;
}

/**
 * Métadonnées complètes d'une page, y compris l'aperçu de partage : chaque page
 * annonce son propre titre (« Nos podcasts – Bobo News »), son résumé, son URL
 * et son image. Sans cela, les pages héritaient de celles de l'accueil.
 */
export function buildPageMetadata({ title, description, path, kicker, accent, image, type = "website", noIndex }: PageMetadataInput): Metadata {
  const fullTitle = `${title} – ${SITE_NAME}`;
  const url = `${SITE_URL}${path}`;
  const images = [
    image
      ? { url: image.url, alt: image.alt ?? title, ...(image.width ? { width: image.width } : {}), ...(image.height ? { height: image.height } : {}) }
      : { url: shareImageUrl(title, kicker, accent), width: 1200, height: 630, alt: fullTitle, type: "image/png" },
  ];

  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: url },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
    openGraph: { type, locale: "fr_FR", siteName: SITE_NAME, title: fullTitle, description, url, images },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: images.map((item) => item.url) },
  };
}
