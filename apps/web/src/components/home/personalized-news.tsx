"use client";

import { useState, useSyncExternalStore } from "react";
import { HomepageArticleRow } from "@/components/home/homepage-article-row";
import type { Article, Category, CategorySlug } from "@/lib/types";

const storageKey = "bobo-news:preferred-topics";
const emptyTopics = "[]";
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
  for (const article of topics.length ? preferred : [...trending, ...articles]) {
    if (picks.length >= 6) break;
    if (seen.has(article.slug)) continue;
    picks.push(article);
    seen.add(article.slug);
  }

  return picks;
}

export function PersonalizedNews({ topics, articles, trending }: {
  topics: Category[];
  articles: SelectionArticle[];
  trending: SelectionArticle[];
}) {
  const saved = useSyncExternalStore(subscribe, getSavedTopics, () => emptyTopics);
  const [override, setOverride] = useState<CategorySlug[]>();
  const selected = override ?? parseTopics(saved, topics);
  const picks = selectArticles(articles, trending, selected);

  function toggleTopic(slug: CategorySlug, checked: boolean) {
    const next = checked ? [...selected, slug] : selected.filter((topic) => topic !== slug);
    setOverride(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Keep the selection for this visit if storage is unavailable.
    }
  }

  if (!articles.length) return null;

  return (
    <section className="homepage-section personalized-news-section" aria-labelledby="personalized-news-title">
      <div className="homepage-section__header">
        <h2 id="personalized-news-title">Votre sélection</h2>
      </div>

      {topics.length > 0 && (
        <fieldset className="mb-4 min-w-0">
          <legend className="mb-2 text-sm font-semibold text-neutral-700">Les sujets à suivre</legend>
          <div className="flex flex-wrap gap-2">
            {topics.map(({ slug, label }) => (
              <label key={slug} className="flex min-h-11 cursor-pointer items-center gap-2 rounded border border-neutral-300 bg-white px-3 text-sm font-medium text-neutral-900 has-[:checked]:border-[var(--bn-navy)] has-[:checked]:bg-blue-50">
                <input type="checkbox" className="size-4 accent-[var(--bn-navy)]" checked={selected.includes(slug)} onChange={(event) => toggleTopic(slug, event.target.checked)} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <p role="status" className={picks.length ? "sr-only" : "text-sm text-neutral-700"}>
        {picks.length ? `${picks.length} articles dans votre sélection.` : "Aucun article récent dans les rubriques sélectionnées."}
      </p>
      <ul aria-label="Articles recommandés" className="personalized-news__feed m-0 min-w-0 list-none p-0">
        {picks.map((article) => (
          <li key={article.slug} className="min-w-0">
            <HomepageArticleRow article={{ ...article, content: "", excerpt: "", status: "published" }} variant="compact" />
          </li>
        ))}
      </ul>
    </section>
  );
}
