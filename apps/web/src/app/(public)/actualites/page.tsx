import type { Metadata } from "next";
import { NewsFeed } from "@/components/news/news-feed";
import { Container } from "@/components/ui/container";
import { findFallbackImage } from "@/lib/news/find-image";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Actualités - Bobo News",
  description:
    "Flux d'actualités récentes : à la une, France, international, politique, économie, technologie, sport, culture, santé.",
  robots: { index: true, follow: true },
  openGraph: {
    title: "Actualités - Bobo News",
    description:
      "Flux d'actualités récentes : à la une, France, international, politique, économie, technologie, sport, culture, santé.",
    images: [{ url: findFallbackImage("a-la-une") }],
  },
};

export default function ActualitesPage() {
  return (
    <Container className="py-[var(--space-page-y)]">
      <NewsFeed />
    </Container>
  );
}
