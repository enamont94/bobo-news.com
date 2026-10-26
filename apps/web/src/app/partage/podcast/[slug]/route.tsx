import { loadSharePhoto, renderShareCard } from "@/lib/share-card";
import { getPublishedPodcastEpisode } from "@/services/podcast-episodes.service";

/** Image de partage d'un épisode (1200×630) : sa couverture, son titre et la signature Bobo News. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const episode = await getPublishedPodcastEpisode(slug);
  if (!episode) return renderShareCard({ title: "Nos podcasts", kicker: "Bobo News Podcasts", photo: null });
  return renderShareCard({ title: episode.seoTitle || episode.title, kicker: episode.category || "Podcast", label: "Podcast", photo: await loadSharePhoto(episode.coverUrl) });
}
