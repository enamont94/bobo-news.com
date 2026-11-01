import Link from "next/link";
import { getPodcastShows } from "@/services/podcasts.service";

export async function OriginalReportages({ full = false }: { full?: boolean }) {
  const shows = await getPodcastShows();
  // Only the verified Bobo Productions channel; partner shows stay in Podcasts.
  const production = shows.find((show) => show.slug === "bobo-prod");
  const videos = production?.videos.slice(0, full ? 24 : 3) ?? [];
  return (
    <section className="my-8 rounded-2xl bg-neutral-950 p-6 text-white sm:p-8" aria-labelledby="original-reportages-title">
      <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">Bobo News × Bobo Productions</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <h2 id="original-reportages-title" className="text-2xl font-bold sm:text-3xl">Nos reportages et productions</h2>
        {!full ? <Link href="/reportages" className="font-semibold underline underline-offset-4">Tous nos reportages</Link> : null}
      </div>
      <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-300">Sur le terrain et en coulisses : découvrez les productions de Bobo Productions, le travail des journalistes, reporters, JRI et réalisateurs. Retrouvez dès maintenant leurs vidéos sur leur chaîne, en attendant les comptes officiels BoboNews.</p>
      {videos.length ? <div className="mt-6 grid gap-6 md:grid-cols-3">
        {videos.map((video) => <article key={video.id}>
          <div className="aspect-video overflow-hidden rounded-lg">
            <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}?rel=0`} title={video.title} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          </div>
          <h3 className="mt-3 font-semibold leading-6">{video.title}</h3>
          <p className="mt-1 text-xs text-neutral-400">Production : Bobo Productions</p>
        </article>)}
      </div> : <p className="mt-5 text-neutral-300">Retrouvez les productions sur la chaîne Bobo Productions.</p>}
      {production ? <a className="mt-6 inline-block text-sm font-semibold underline underline-offset-4" href={production.channelUrl} target="_blank" rel="noopener noreferrer">Voir la chaîne Bobo Productions</a> : null}
    </section>
  );
}
