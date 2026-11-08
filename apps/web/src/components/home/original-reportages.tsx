import Link from "next/link";
import { getPodcastShows } from "@/services/podcasts.service";

export async function OriginalReportages({ full = false }: { full?: boolean }) {
  const shows = await getPodcastShows();
  // Only the verified Bobo Productions channel; partner shows stay in Podcasts.
  const production = shows.find((show) => show.slug === "bobo-prod");
  const videos = production?.videos.slice(0, full ? 24 : 3) ?? [];
  return (
    <section className="my-8 rounded-lg border border-[var(--bn-line)] bg-neutral-50 p-4 text-[var(--bn-ink)] sm:p-6" aria-labelledby="original-reportages-title">
      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--bn-navy)]">Bobo News × Bobo Productions</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <h2 id="original-reportages-title" className="text-2xl font-bold sm:text-3xl">Nos reportages et productions</h2>
        {!full ? <Link href="/reportages" className="font-semibold underline underline-offset-4">Tous nos reportages</Link> : null}
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--bn-text)]">Retrouvez les reportages de terrain et les productions vidéo des équipes de Bobo Productions.</p>
      {videos.length ? <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((video) => <article key={video.id} className="min-w-0">
          <div className="aspect-video overflow-hidden rounded-lg">
            <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}?rel=0`} title={video.title} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          </div>
          <p className="mt-3 text-xs font-semibold text-[var(--bn-navy)]">🎥 Reportage BoboProd</p>
          <h3 className="mt-3 break-words font-semibold leading-6">{video.title}</h3>
          <p className="mt-1 text-xs text-[var(--bn-muted)]">Production : Bobo Productions</p>
        </article>)}
      </div> : <p className="mt-5 text-[var(--bn-text)]">Retrouvez les productions sur la chaîne Bobo Productions.</p>}
      {production ? <a className="mt-6 inline-block text-sm font-semibold underline underline-offset-4" href={production.channelUrl} target="_blank" rel="noopener noreferrer">Voir la chaîne Bobo Productions</a> : null}
    </section>
  );
}

