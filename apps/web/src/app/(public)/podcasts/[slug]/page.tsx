import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PodcastPlayer } from "@/components/podcasts/podcast-player";
import { EpisodeCard, formatEpisodeDate } from "@/components/podcasts/podcast-episodes";
import { ShareLinks } from "@/components/social/share-links";
import { buildPodcastMetadata, getPodcastCanonical } from "@/lib/podcast-seo";
import { formatPodcastDuration, getApiBaseUrl, getPublishedPodcastEpisode, getPublishedPodcastEpisodes, podcastSummary } from "@/services/podcast-episodes.service";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const episode = await getPublishedPodcastEpisode(slug);
  return episode ? buildPodcastMetadata(episode) : { title: "Épisode introuvable", robots: { index: false } };
}

export default async function PodcastEpisodePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [episode, all] = await Promise.all([getPublishedPodcastEpisode(slug), getPublishedPodcastEpisodes()]);
  if (!episode) notFound();

  const canonical = getPodcastCanonical(episode.slug);
  const date = formatEpisodeDate(episode.publishedAt);
  const duration = formatPodcastDuration(episode.durationSeconds);
  const more = all.filter((item) => item.id !== episode.id).slice(0, 3);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "PodcastEpisode",
    name: episode.title,
    description: podcastSummary(episode, 300),
    url: canonical,
    ...(episode.publishedAt ? { datePublished: episode.publishedAt } : {}),
    ...(episode.durationSeconds ? { timeRequired: `PT${Math.round(episode.durationSeconds / 60)}M` } : {}),
    ...(episode.coverUrl ? { image: episode.coverUrl } : {}),
    ...(episode.mediaKind === "audio" && episode.mediaUrl ? { associatedMedia: { "@type": "MediaObject", contentUrl: episode.mediaUrl } } : {}),
    partOfSeries: { "@type": "PodcastSeries", name: "Bobo News Podcasts", url: "https://bobo-news.com/podcasts" },
    publisher: { "@type": "Organization", name: "Bobo News", url: "https://bobo-news.com" },
    inLanguage: "fr-FR",
  };

  return (
    <div className="podcasts-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article className="podcast-detail">
        <Link href="/podcasts" className="podcast-detail__back"><ArrowLeft aria-hidden="true" /> Tous les podcasts</Link>
        <div className="podcast-detail__head">
          {episode.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- couverture déjà dimensionnée
            <img className="podcast-detail__cover" src={episode.coverUrl} alt={`Couverture de « ${episode.title} »`} />
          ) : null}
          <div>
            <p className="podcast-episode__meta">
              {episode.category ? <span className="podcast-episode__category">{episode.category}</span> : null}
              {date ? <time dateTime={episode.publishedAt ?? undefined}>{date}</time> : null}
              {duration ? <span>{duration}</span> : null}
            </p>
            <h1>{episode.title}</h1>
          </div>
        </div>
        <PodcastPlayer episode={episode} playUrl={`${getApiBaseUrl()}/podcast-episodes/${encodeURIComponent(episode.slug)}/play`} />
        {episode.description ? (
          <div className="podcast-detail__description">
            {episode.description.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          </div>
        ) : null}
        <div className="article-share-end"><ShareLinks canonical={canonical} title={episode.title} excerpt={podcastSummary(episode)} /></div>
      </article>
      {more.length ? (
        <section className="podcast-detail__more" aria-labelledby="podcast-more-title">
          <h2 id="podcast-more-title" className="podcast-episodes__heading">À écouter aussi</h2>
          <ul className="podcast-episodes__grid">{more.map((item) => <li key={item.id}><EpisodeCard episode={item} /></li>)}</ul>
        </section>
      ) : null}
    </div>
  );
}
