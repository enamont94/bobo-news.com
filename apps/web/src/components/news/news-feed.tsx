"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import { NEWS_CATEGORIES } from "@/lib/news/queries";
import type { NewsArticle, NewsCategorySlug } from "@/lib/news/types";
import { cn } from "@/lib/utils";
import { NewsCard } from "./news-card";
import { NewsHeroCard } from "./news-hero-card";
import { NewsGridSkeleton, NewsHeroSkeleton } from "./news-skeleton";

const HERO_COUNT = 1;

type FeedState = {
  status: "idle" | "loading" | "success" | "empty" | "error";
  articles: NewsArticle[];
  nextCursor: number | null;
  loadingMore: boolean;
  error: string | null;
};

const INITIAL_STATE: FeedState = {
  status: "idle",
  articles: [],
  nextCursor: null,
  loadingMore: false,
  error: null,
};

export function NewsFeed() {
  const [category, setCategory] = useState<NewsCategorySlug>("a-la-une");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [state, setState] = useState<FeedState>({ ...INITIAL_STATE, status: "loading" });

  // Diffère la recherche saisie pour réinitialiser correctement le curseur.
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const fetchPage = useCallback(
    async (opts: { cursor?: number; append?: boolean } = {}) => {
      const requestId = ++requestIdRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (opts.append) {
        setState((prev) => ({ ...prev, loadingMore: true }));
      } else {
        setState((prev) => ({ ...prev, status: "loading", error: null }));
      }

      const params = new URLSearchParams();
      params.set("category", category);
      if (submittedQuery) params.set("q", submittedQuery);
      if (opts.cursor) params.set("start", String(opts.cursor));

      try {
        const response = await fetch(`/api/news?${params}`, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error ?? "Le flux d'actualités est indisponible.");
        }

        // Évite les réponses hors-ordre si une autre requête est partie entre-temps.
        if (requestId !== requestIdRef.current) return;

        const data = await response.json();
        const articles: NewsArticle[] = Array.isArray(data.articles) ? data.articles : [];
        const nextCursor: number | null = data.nextCursor ?? null;

        setState((prev) => {
          const merged = opts.append ? [...prev.articles, ...articles] : articles;
          const isEmpty = merged.length === 0;
          return {
            status: isEmpty ? "empty" : "success",
            articles: merged,
            nextCursor,
            loadingMore: false,
            error: null,
          };
        });
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
        if (requestId !== requestIdRef.current) return;

        setState({
          status: opts.append ? "success" : "error",
          articles: opts.append ? state.articles : [],
          nextCursor: null,
          loadingMore: false,
          error: "La recherche est momentanément indisponible. Découvrez les dernières actualités ci-dessous.",
        });
      }
    },
    [category, submittedQuery, state.articles],
  );

  // Recharge quand la catégorie ou la recherche changent.
  useEffect(() => {
    // Le chargement déclenche setState (chargement/résultat/erreur) : c'est
    // le comportement attendu d'un flux dynamique.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, submittedQuery]);

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmittedQuery(query.trim());
  };

  const handleClearSearch = () => {
    setQuery("");
    setSubmittedQuery("");
  };

  const handleRetry = () => {
    fetchPage();
  };

  const hero = state.articles[0];
  const rest =
    state.status === "success" || state.status === "empty"
      ? state.articles
      : [];
  const restArticles = rest.slice(HERO_COUNT);

  return (
    <div className="space-y-10">
      {/* En-tête éditorial */}
      <header className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-neutral-950 sm:text-4xl">Actualités</h1>
          <p className="mt-2 text-sm text-neutral-600">
            Un flux d&apos;actualités récentes, mis à jour régulièrement. France, international, politique, économie, tech, sport, culture et santé.
          </p>
        </div>

        <form onSubmit={handleSearch} className="relative flex max-w-xl" role="search">
          <label className="sr-only" htmlFor="news-search-input">
            Rechercher une actualité
          </label>
          <input
            id="news-search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher une actualité"
            className="h-12 min-w-0 flex-1 border border-neutral-300 bg-neutral-50 px-4 text-base outline-none transition focus:border-neutral-950 focus:bg-white"
          />
          {query ? (
            <button
              type="button"
              onClick={handleClearSearch}
              className="touch-target inline-flex h-12 w-12 shrink-0 items-center justify-center border-l border-neutral-300 text-neutral-700"
              aria-label="Effacer la recherche"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          ) : null}
          <button
            type="submit"
            className="touch-target inline-flex h-12 w-14 shrink-0 items-center justify-center border-l border-neutral-300 border-neutral-950 bg-neutral-950 text-white"
            aria-label="Rechercher"
          >
            <Search aria-hidden="true" className="h-5 w-5" />
          </button>
        </form>

        <nav aria-label="Filtrer par catégorie" className="flex flex-wrap gap-2">
          {NEWS_CATEGORIES.map((item) => {
            const active = category === item.slug;
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => setCategory(item.slug)}
                aria-pressed={active}
                className={cn(
                  "touch-target inline-flex items-center border px-3 py-2 text-sm font-semibold transition-colors",
                  active
                    ? "border-neutral-950 bg-neutral-950 text-white"
                    : "border-neutral-300 bg-white text-neutral-900 hover:border-neutral-950",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {submittedQuery ? (
          <p className="text-sm text-neutral-600">
            Résultats pour <span className="font-semibold text-neutral-950">« {submittedQuery} »</span>
            {" "}— {NEWS_CATEGORIES.find((c) => c.slug === category)?.label}
          </p>
        ) : null}
      </header>

      {/* Contenu */}
      <div>
        {state.status === "loading" ? (
          <div className="space-y-8">
            <NewsHeroSkeleton />
            <NewsGridSkeleton count={6} />
          </div>
        ) : state.status === "error" ? (
          <div className="border border-red-200 bg-red-50 p-8 text-center">
            <p className="text-sm font-medium text-red-800">
              {state.error ?? "Le flux d'actualités n'a pas pu être chargé."}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="touch-target mt-5 inline-flex items-center gap-2 border border-red-800 bg-white px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50"
            >
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              Réessayer
            </button>
          </div>
        ) : state.status === "empty" ? (
          <div className="border border-neutral-200 bg-white p-8 text-center">
            <p className="text-sm text-neutral-600">
              Aucune actualité récente trouvée pour cette catégorie. Essayez une autre rubrique ou affinez votre recherche.
            </p>
            {submittedQuery ? (
              <button
                type="button"
                onClick={handleClearSearch}
                className="touch-target mt-5 inline-flex items-center border border-neutral-950 px-4 py-2 text-sm font-semibold text-neutral-950"
              >
                Réinitialiser la recherche
              </button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-8">
            {hero ? <NewsHeroCard article={hero} /> : null}

            {restArticles.length > 0 ? (
              <div className="news-grid">
                {restArticles.map((article, index) => (
                  <NewsCard key={article.id} article={article} priority={index < 3} />
                ))}
              </div>
            ) : null}

            {/* Chargement progressif */}
            <div className="flex flex-col items-center gap-4">
              {state.loadingMore ? <NewsGridSkeleton count={3} /> : null}
              {state.nextCursor && !state.loadingMore ? (
                <button
                  type="button"
                  onClick={() => fetchPage({ cursor: state.nextCursor ?? undefined, append: true })}
                  className="touch-target inline-flex items-center gap-2 border border-neutral-950 bg-white px-5 py-2.5 text-sm font-semibold text-neutral-950 hover:bg-neutral-50"
                >
                  Charger plus d&apos;articles
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
