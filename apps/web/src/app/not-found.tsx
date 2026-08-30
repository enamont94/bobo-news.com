import Link from "next/link";
import { Search } from "lucide-react";
import { Container } from "@/components/ui/container";

export const metadata = {
  title: "Page introuvable - Bobo News",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <Container className="flex min-h-[60vh] flex-col items-center justify-center py-[var(--space-page-y)]">
      <div className="mx-auto max-w-lg text-center">
        <p className="text-6xl font-bold text-neutral-200 sm:text-8xl">404</p>
        <h1 className="mt-4 text-2xl font-bold text-neutral-950 sm:text-3xl">
          Page introuvable
        </h1>
        <p className="mt-3 text-base text-neutral-600 sm:text-lg">
          La page que vous recherchez n&apos;existe pas ou a été déplacée.
        </p>

        <p className="mt-3 text-sm leading-6 text-neutral-600">
          Pour retrouver une ressource, consultez le <a className="underline" href="/sitemap.xml">sitemap</a> ou les <a className="underline" href="/llms.txt">instructions pour les agents</a>.
        </p>

        <div className="mt-8">
          <form action="/search" method="get" className="flex border border-neutral-300">
            <label className="sr-only" htmlFor="notfound-search">
              Rechercher une actualité
            </label>
            <input
              id="notfound-search"
              name="q"
              type="search"
              placeholder="Rechercher une actualité"
              className="h-12 min-w-0 flex-1 px-4 text-base outline-none"
            />
            <button
              type="submit"
              className="touch-target flex h-12 w-12 shrink-0 items-center justify-center border-l border-neutral-300 bg-neutral-950 text-white"
              aria-label="Rechercher"
            >
              <Search aria-hidden="true" className="h-5 w-5" />
            </button>
          </form>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="touch-target inline-flex items-center border border-neutral-950 bg-neutral-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
          >
            Retour à l&apos;accueil
          </Link>
          <Link
            href="/actualites"
            className="touch-target inline-flex items-center border border-neutral-300 bg-white px-5 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-neutral-50"
          >
            Dernières actualités
          </Link>
        </div>
      </div>
    </Container>
  );
}
