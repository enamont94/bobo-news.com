import type { Metadata } from "next";
import { podcastSummary, type PodcastEpisode } from "@/services/podcast-episodes.service";

const SITE_URL = "https://bobo-news.com";

export function getPodcastCanonical(slug: string) {
  return `${SITE_URL}/podcasts/${encodeURIComponent(slug)}`;
}

/** Métadonnées d'un épisode : champs SEO saisis dans l'administration, sinon déduits du contenu. */
export function buildPodcastMetadata(episode: PodcastEpisode): Metadata {
  const canonical = getPodcastCanonical(episode.slug);
  const headline = (episode.seoTitle?.trim() || episode.title).replace(/\s*[-–—|]\s*Bobo News\s*$/i, "");
  const title = `${headline} – Bobo News Podcasts`;
  const description = podcastSummary(episode);
  const card = { url: `/partage/podcast/${encodeURIComponent(episode.slug)}`, width: 1200, height: 630, alt: headline, type: "image/jpeg" };
  const images = episode.seoImageUrl ? [{ url: episode.seoImageUrl, alt: headline }, card] : [card];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      locale: "fr_FR",
      siteName: "Bobo News",
      title,
      description,
      url: canonical,
      ...(episode.publishedAt ? { publishedTime: episode.publishedAt } : {}),
      images,
      ...(episode.mediaKind === "audio" && episode.mediaUrl ? { audio: [{ url: episode.mediaUrl }] } : {}),
    },
    twitter: { card: "summary_large_image", title, description, images: images.map((image) => image.url) },
  };
}
