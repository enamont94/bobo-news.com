import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { ArticleCard } from "@/components/article/article-card";
import { Container } from "@/components/ui/container";
import { getLatestArticles, searchArticles } from "@/services/articles.service";

const MAX_QUERY_LENGTH = 200;

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }): Promise<Metadata> {
  const params = await searchParams;
  const query = Array.isArray(params.q) ? params.q[0] : params.q;

  if (!query) {
    return buildPageMetadata({ title: "Recherche", description: "Rechercher une actualité sur Bobo News.", path: "/search", kicker: "Rechercher" });
  }

  const safeQuery = query.slice(0, MAX_QUERY_LENGTH);
  return buildPageMetadata({ title: `Recherche : « ${safeQuery} »`, description: `Résultats de recherche pour « ${safeQuery} » sur Bobo News.`, path: `/search?q=${encodeURIComponent(safeQuery)}`, kicker: "Recherche", noIndex: true });
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = rawQuery?.slice(0, MAX_QUERY_LENGTH) ?? "";
  const articles = query ? await searchArticles(query) : await getLatestArticles(6);

  return (
    <Container className="py-[var(--space-page-y)]">
      <section className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold text-neutral-950 sm:text-3xl md:text-4xl">Recherche</h1>
        <form action="/search" method="get" className="mt-4 flex border border-neutral-300 sm:mt-6">
          <label className="sr-only" htmlFor="search-page-input">
            Rechercher une actualité
          </label>
          <input
            id="search-page-input"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="Rechercher une actualité"
            maxLength={MAX_QUERY_LENGTH}
            className="h-12 min-w-0 flex-1 px-4 text-base outline-none"
          />
          <button type="submit" className="touch-target flex h-12 w-12 shrink-0 items-center justify-center border-l border-neutral-300 sm:w-14" aria-label="Rechercher">
            <Search aria-hidden="true" className="h-5 w-5" />
          </button>
        </form>
        {query && (
          <p className="mt-3 text-sm text-neutral-600 sm:mt-4">
            {articles.length > 0
              ? `${articles.length} résultat${articles.length > 1 ? "s" : ""} pour « ${query} »`
              : `Aucun résultat pour « ${query} »`}
          </p>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-2xl font-semibold text-neutral-950">
          {query ? `Résultats pour « ${query} »` : "Dernières actualités"}
        </h2>
        {articles.length > 0 ? (
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
            {articles.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        ) : (
          <div className="border border-neutral-200 bg-neutral-50 p-8 text-center">
            <p className="text-sm text-neutral-600">
              Aucun article ne correspond à votre recherche. Essayez avec d&apos;autres mots-clés ou parcourez nos rubriques.
            </p>
            <Link
              href="/"
              className="touch-target mt-5 inline-flex items-center border border-neutral-950 bg-white px-4 py-2 text-sm font-semibold text-neutral-950 hover:bg-neutral-50"
            >
              Retour à l&apos;accueil
            </Link>
          </div>
        )}
        <Link href="/" className="touch-target mt-8 inline-flex items-center border border-neutral-950 px-4 py-2 text-sm font-semibold text-neutral-950">
          Retour à l&apos;accueil
        </Link>
      </section>
    </Container>
  );
}
