"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { ArticleCard } from "@/components/article/article-card";
import type { Article, Category, CategorySlug } from "@/lib/types";

const storageKey = "bobo-news:preferred-topics";
const emptyTopics = "[]";
const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bn-blue)]";
const primaryAction = `inline-flex min-h-11 items-center justify-center border border-transparent bg-[var(--bn-navy)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--bn-blue)] disabled:opacity-50 ${focusStyle}`;

function focusFirstTopic(form: HTMLFormElement | null) {
  form?.querySelector<HTMLInputElement>("input")?.focus();
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getSavedTopics() {
  try {
    return window.localStorage.getItem(storageKey) ?? emptyTopics;
  } catch {
    return emptyTopics;
  }
}

function parseTopics(raw: string, topics: Category[]): CategorySlug[] {
  try {
    const saved: unknown = JSON.parse(raw);
    return Array.isArray(saved) ? topics.filter(({ slug }) => saved.includes(slug)).map(({ slug }) => slug) : [];
  } catch {
    return [];
  }
}

export type SelectionArticle = Pick<Article,
  "id" | "slug" | "title" | "category" | "imageUrl" | "imageAlt" | "imageCredit" |
  "imageKind" | "imageSource" | "publishedAt" | "updatedAt" | "readingTime" | "badge" | "tags"
>;

function selectArticles(articles: SelectionArticle[], trending: SelectionArticle[], topics: CategorySlug[]) {
  const preferred = articles.filter(({ category }) => topics.includes(category));
  const discovery = topics.length ? [...trending, ...articles].find(({ category }) => !topics.includes(category)) : undefined;
  const trend = trending.find(({ category }) => topics.includes(category));
  const queues = new Map(topics.map((topic) => [
    topic,
    preferred.filter(({ category, slug }) => category === topic && slug !== trend?.slug),
  ]));
  const picks: SelectionArticle[] = [];

  while (picks.length < 4 && [...queues.values()].some((queue) => queue.length)) {
    for (const queue of queues.values()) {
      const article = queue.shift();
      if (article) picks.push(article);
      if (picks.length === 4) break;
    }
  }

  if (trend) picks.push(trend);
  const seen = new Set(picks.map(({ slug }) => slug));
  for (const article of [...preferred, ...trending, ...articles]) {
    if (picks.length >= (discovery ? 5 : 6)) break;
    if (seen.has(article.slug) || article.slug === discovery?.slug) continue;
    picks.push(article);
    seen.add(article.slug);
  }

  if (discovery) picks.push(discovery);
  return { picks, discovery };
}

export function PersonalizedNews({ topics, articles, trending }: {
  topics: Category[];
  articles: SelectionArticle[];
  trending: SelectionArticle[];
}) {
  const saved = useSyncExternalStore(subscribe, getSavedTopics, () => emptyTopics);
  const [override, setOverride] = useState<CategorySlug[]>();
  const [draft, setDraft] = useState<CategorySlug[] | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const selected = override ?? parseTopics(saved, topics);
  const { picks, discovery } = selectArticles(articles, trending, selected);

  if (!articles.length) return null;

  return (
    <section className="homepage-section my-8" aria-labelledby="personalized-news-title">
      <div className="homepage-section__header flex-wrap gap-4">
        <div>
          <h2 id="personalized-news-title" ref={heading} tabIndex={-1}>Votre sélection</h2>
        </div>
        {selected.length > 0 && draft === null && (
          <button type="button" onClick={() => setDraft(selected)} className={`inline-flex min-h-11 items-center text-sm font-semibold text-[var(--bn-navy)] underline underline-offset-4 ${focusStyle}`}>
            Modifier mes sujets
          </button>
        )}
      </div>

      {draft !== null ? (
        <form ref={focusFirstTopic} className="mb-6 border border-neutral-200 bg-white p-4 sm:p-6" onSubmit={(event) => {
          event.preventDefault();
          setOverride(draft);
          try {
            window.localStorage.setItem(storageKey, JSON.stringify(draft));
          } catch {
            // The selection remains available for this visit.
          }
          setDraft(null);
          heading.current?.focus();
        }}>
          <fieldset>
            <legend className="text-base font-semibold text-neutral-950">Quels sujets voulez-vous suivre ?</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {topics.map(({ slug, label }) => (
                <label key={slug} className="cursor-pointer">
                  <input type="checkbox" className="peer sr-only" checked={draft.includes(slug)} onChange={(event) => {
                    setDraft(event.target.checked ? [...draft, slug] : draft.filter((item) => item !== slug));
                  }} />
                  <span className="inline-flex min-h-11 items-center border border-neutral-300 bg-white hover:border-[var(--bn-blue)] px-4 text-sm font-semibold text-neutral-900 peer-checked:border-[var(--bn-navy)] peer-checked:bg-[var(--bn-navy)] peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--bn-navy)]">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" disabled={!draft.length && !selected.length} className={primaryAction}>
              {draft.length ? "Voir ma sélection" : "Revenir à la sélection générale"}
            </button>
            <button type="button" className={`min-h-11 border border-neutral-300 px-4 text-sm font-semibold text-neutral-900 hover:bg-neutral-50 ${focusStyle}`} onClick={() => {
              setDraft(null);
              heading.current?.focus();
            }}>Annuler</button>
          </div>
        </form>
      ) : !selected.length && topics.length > 0 ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-y border-neutral-200 bg-white py-4 sm:py-6">
          <div>
            <p className="font-bold text-neutral-950">Les actus de vos rubriques préférées</p>
            <p className="mt-1 text-sm text-neutral-700">Choisissez vos sujets pour les voir en priorité.</p>
          </div>
          <button type="button" onClick={() => setDraft([])} className={primaryAction}>
            Personnaliser ma sélection
          </button>
        </div>
      ) : null}

      <ul aria-label="Articles recommandés" tabIndex={0} className={`grid min-w-0 list-none auto-cols-[minmax(0,calc(100%_-_2rem))] grid-flow-col gap-4 overflow-x-auto snap-x snap-proximity pb-2 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-2 lg:grid-cols-3 ${focusStyle}`}>
        {picks.map((article) => (
          <li key={article.slug} className="relative min-w-0 snap-start">
            {article.slug === discovery?.slug && (
              <span className="absolute left-2 top-2 z-10 bg-[var(--bn-navy)] px-2 py-1 text-xs font-semibold text-white">À découvrir</span>
            )}
            <ArticleCard article={{ ...article, content: "", excerpt: "", status: "published" }} compact className="h-full" />
          </li>
        ))}
      </ul>
    </section>
  );
}
