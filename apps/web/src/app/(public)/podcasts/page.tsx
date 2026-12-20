import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Headphones, Radio } from "lucide-react";
import { VideoCarousel } from "@/components/podcasts/video-carousel";
import { getPodcastShows, getPodcastStats } from "@/services/podcasts.service";
import { PodcastStatsBand } from "@/components/podcasts/podcast-stats";
import { formatViews } from "@/lib/format-views";
import { PodcastEpisodesSection, PodcastsEmptyState } from "@/components/podcasts/podcast-episodes";
import { getApiBaseUrl, getPublishedPodcastEpisodes } from "@/services/podcast-episodes.service";

export const metadata: Metadata = buildPageMetadata({ title: "Nos podcasts", description: "Les podcasts et émissions vidéo de Bobo News : The Rizlaine Podcast, Ça Bouillonne, Faktuel, Actu Clap, Long Format, Bobo Prod, Objectif Planète Propre, The Grizzly Show, Grenade et Hors Jeux.", path: "/podcasts", kicker: "Bobo News Podcasts" });

export const revalidate = 600;

export default async function PodcastsPage() {
  const [shows, episodes] = await Promise.all([getPodcastShows(), getPublishedPodcastEpisodes()]);
  const apiBase = getApiBaseUrl();
  const playUrl = (slug: string) => `${apiBase}/podcast-episodes/${encodeURIComponent(slug)}/play`;
  const featuredShow = shows.find((show) => show.videos.length && show.kind === "videos") ?? shows.find((show) => show.videos.length);
  const featured = featuredShow?.videos[0];
  const stats = getPodcastStats(shows);

  const sections = shows.map((show) => (
    <section key={show.slug} id={show.slug} className="podcast-show" aria-labelledby={`${show.slug}-title`} style={{ ["--show-accent" as string]: show.accent }}>
      <header className="podcast-show__header">
        <div>
          <p className="podcast-show__kicker">
            <Headphones aria-hidden="true" className="h-4 w-4" /> {show.kicker}
          </p>
          <h2 id={`${show.slug}-title`}>{show.name}</h2>
          <p className="podcast-show__tagline">{show.tagline}</p>
        </div>
        <div className="podcast-show__meta">
          <span>
            {show.videos.length} {show.kind === "shorts" ? "formats courts" : "vidéos"}
          </span>
          {show.views > 0 ? <span>{formatViews(show.views)}</span> : null}
          <Link href={show.channelUrl} target="_blank" rel="noopener noreferrer">
            Voir la chaîne <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </header>
      <VideoCarousel showName={show.name} videos={show.videos} vertical={show.kind === "shorts"} />
    </section>
  ));

  return (
    <div className="podcasts-page">
      <section className="podcasts-hero" aria-labelledby="podcasts-title">
        <div className="podcasts-hero__inner">
          <div className="podcasts-hero__copy">
            <p className="podcasts-hero__eyebrow">
              <Radio aria-hidden="true" className="h-4 w-4" /> Bobo News Podcasts
            </p>
            <h1 id="podcasts-title">Nos podcasts</h1>
            <p>Entretiens, formats longs et coulisses : toutes les émissions vidéo de la famille Bobo, rangées par émission.</p>
            <nav className="podcasts-hero__shows" aria-label="Émissions">
              {shows.map((show) => (
                <a key={show.slug} href={`#${show.slug}`} style={{ ["--show-accent" as string]: show.accent }}>
                  {show.name}
                </a>
              ))}
            </nav>
          </div>

          {featured && featuredShow ? (
            <div className="podcasts-hero__featured">
              <p className="podcasts-hero__label">À l’affiche · {featuredShow.name}</p>
              <div className="podcasts-hero__player">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${featured.id}?rel=0&modestbranding=1`}
                  title={featured.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                />
              </div>
              <p className="podcasts-hero__title">{featured.title}</p>
            </div>
          ) : null}
        </div>
      </section>

      {stats.totalViews > 0 ? (
        <div className="podcasts-sections">
          <PodcastStatsBand stats={stats} />
        </div>
      ) : null}

      <div className="podcasts-sections">
        {!episodes.length && !shows.some((show) => show.videos.length) ? <PodcastsEmptyState /> : null}
        {sections.slice(0, 3)}
        <PodcastEpisodesSection episodes={episodes} playUrl={playUrl} />
        {sections.slice(3)}
      </div>
    </div>
  );
}
