import Link from "next/link";
import { CalendarDays, Clock, Headphones, Mic } from "lucide-react";
import { PodcastPlayer } from "./podcast-player";
import { formatPodcastDuration, podcastSummary, type PodcastEpisode } from "@/services/podcast-episodes.service";

export function formatEpisodeDate(value: string | null) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
}

function EpisodeMeta({ episode }: { episode: PodcastEpisode }) {
  const date = formatEpisodeDate(episode.publishedAt);
  const duration = formatPodcastDuration(episode.durationSeconds);
  return (
    <p className="podcast-episode__meta">
      {episode.category ? <span className="podcast-episode__category">{episode.category}</span> : null}
      {date ? <span><CalendarDays aria-hidden="true" /> <time dateTime={episode.publishedAt ?? undefined}>{date}</time></span> : null}
      {duration ? <span><Clock aria-hidden="true" /> {duration}</span> : null}
    </p>
  );
}

function Cover({ episode, priority }: { episode: PodcastEpisode; priority?: boolean }) {
  return episode.coverUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- couvertures stockées dans R2 ou chez la plateforme, déjà dimensionnées
    <img src={episode.coverUrl} alt="" loading={priority ? "eager" : "lazy"} decoding="async" />
  ) : (
    <span className="podcast-episode__placeholder" aria-hidden="true"><Mic /></span>
  );
}

/** Dernier épisode mis en avant (couverture, résumé et lecteur). */
export function FeaturedEpisode({ episode, playUrl }: { episode: PodcastEpisode; playUrl: (slug: string) => string }) {
  return (
    <article className="podcast-featured" aria-labelledby="podcast-featured-title">
      <div className="podcast-featured__cover"><Cover episode={episode} priority /></div>
      <div className="podcast-featured__body">
        <p className="podcast-featured__label"><Headphones aria-hidden="true" /> Dernier épisode</p>
        <h2 id="podcast-featured-title"><Link href={`/podcasts/${episode.slug}`}>{episode.title}</Link></h2>
        <EpisodeMeta episode={episode} />
        <p className="podcast-featured__summary">{podcastSummary(episode, 280)}</p>
        <PodcastPlayer episode={episode} playUrl={playUrl(episode.slug)} />
      </div>
    </article>
  );
}

export function EpisodeCard({ episode }: { episode: PodcastEpisode }) {
  return (
    <article className="podcast-episode">
      <Link href={`/podcasts/${episode.slug}`} className="podcast-episode__cover" tabIndex={-1} aria-hidden="true">
        <Cover episode={episode} />
      </Link>
      <div className="podcast-episode__body">
        <EpisodeMeta episode={episode} />
        <h3><Link href={`/podcasts/${episode.slug}`}>{episode.title}</Link></h3>
        <p>{podcastSummary(episode, 150)}</p>
      </div>
    </article>
  );
}

/** Épisodes publiés depuis l'administration : le plus récent en vedette, les autres en cartes. */
export function PodcastEpisodesSection({ episodes, playUrl }: { episodes: PodcastEpisode[]; playUrl: (slug: string) => string }) {
  if (!episodes.length) return null;
  const [featured, ...others] = episodes;
  return (
    <section className="podcast-episodes" aria-labelledby="podcast-episodes-title">
      <h2 id="podcast-episodes-title" className="sr-only">Épisodes Bobo News</h2>
      <FeaturedEpisode episode={featured} playUrl={playUrl} />
      {others.length ? (
        <>
          <h2 className="podcast-episodes__heading">Tous les épisodes</h2>
          <ul className="podcast-episodes__grid">
            {others.map((episode) => <li key={episode.id}><EpisodeCard episode={episode} /></li>)}
          </ul>
        </>
      ) : null}
    </section>
  );
}

export function PodcastsEmptyState() {
  return (
    <div className="podcast-empty-state">
      <span aria-hidden="true"><Mic /></span>
      <h2>Les premiers épisodes arrivent</h2>
      <p>Aucun podcast n’est publié pour le moment. Revenez bientôt ou suivez l’actualité en attendant.</p>
      <Link href="/actualites">Lire les dernières actualités</Link>
    </div>
  );
}
