import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { ArticleCard } from "@/components/article/article-card";
import { Container } from "@/components/ui/container";
import { getLatestArticles, searchArticles } from "@/services/articles.service";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }): Promise<Metadata> {
  const params = await searchParams;
  const query = Array.isArray(params.q) ? params.q[0] : params.q;

  if (!query) {
    return {
      title: "Recherche - Bobo News",
      description: "Rechercher une actualité sur Bobo News.",
    };
  }

  return {
    title: `Recherche : "${query}" - Bobo News`,
    description: `Résultats de recherche pour "${query}" sur Bobo News.`,
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const params = await searchParams;
  const query = Array.isArray(params.q) ? params.q[0] : params.q;
  const articles = query ? await searchArticles(query) : await getLatestArticles(6);

  return (
    <Container className="py-[var(--space-page-y)]">
      <section className="mx-auto max-w-3xl">
        <h1 className="text-2xl font-bold text-neutral-950 sm:text-3xl md:text-4xl">Recherche</h1>
        <form action="/search" className="mt-4 flex border border-neutral-300 sm:mt-6">
          <label className="sr-only" htmlFor="search-page-input">
            Rechercher
          </label>
          <input
            id="search-page-input"
            name="q"
            type="search"
            defaultValue={query ?? ""}
            placeholder="Rechercher une actualité"
            className="h-12 min-w-0 flex-1 px-4 text-base outline-none"
          />
          <button className="touch-target flex h-12 w-12 shrink-0 items-center justify-center border-l border-neutral-300 sm:w-14" aria-label="Rechercher">
            <Search aria-hidden="true" className="h-5 w-5" />
          </button>
        </form>
        <p className="mt-3 text-sm text-neutral-600 sm:mt-4">
          {"Interface visuelle de recherche. Le moteur de recherche réel sera branché lors de l'intégration API."}
        </p>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-2xl font-semibold text-neutral-950">
          {query ? `Suggestions pour "${query}"` : "Dernières actualités"}
        </h2>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
          {articles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
        <Link href="/" className="touch-target mt-8 inline-flex items-center border border-neutral-950 px-4 py-2 text-sm font-semibold text-neutral-950">
          {"Retour à l'accueil"}
        </Link>
      </section>
    </Container>
  );
}
