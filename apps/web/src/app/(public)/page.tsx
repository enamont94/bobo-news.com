import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/ad-slot";
import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { ArticleCard } from "@/components/article/article-card";
import { Container } from "@/components/ui/container";

import { FeaturedArticles } from "@/components/home/featured-articles";

import { HomeHero } from "@/components/home/home-hero";
import { LatestNews } from "@/components/home/latest-news";
import { LiveFeed } from "@/components/home/live-feed";
import { TrendingTopics } from "@/components/home/trending-topics";


import { getArticleImage } from "@/lib/article-image";
import {
  getArticlesByCategory,
  getFeaturedArticles,
  getHomeHeroArticle,
  getLatestArticles,
  getTimelineItems,
  getTrendingArticles,
} from "@/services/articles.service";

const SITE_NAME = "Bobo News";
const SITE_TAGLINE = "Le média pour tous";

export async function generateMetadata(): Promise<Metadata> {
  const hero = await getHomeHeroArticle();

  return {
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: "L'actualité essentielle, fiable et indépendante. France, international, politique, tech, sport, science et culture.",
    openGraph: {
      title: SITE_NAME,
      description: "L'actualité essentielle, fiable et indépendante.",
      images: hero
        ? [
            {
              url: getArticleImage(hero).src,
              alt: hero.title,
              width: 1200,
              height: 720,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      images: hero ? [getArticleImage(hero).src] : undefined,
    },
  };
}

export default async function HomePage() {
  const [hero, featured, latest, live, trending] = await Promise.all([
    getHomeHeroArticle(),
    getFeaturedArticles(10),
    getLatestArticles(10),
    getTimelineItems(10),
    getTrendingArticles(6),
  ]);

  if (!hero) {
    return (
      <Container className="space-y-[var(--space-section)] py-[var(--space-page-y)]">
        <AnalyticsBeacon eventType="page_view" pagePath="/" />
        <section className="text-center">
          <h1 className="text-2xl font-bold text-neutral-950">
            Aucun article complet disponible pour le moment.
          </h1>
        </section>
      </Container>
    );
  }

  // Deduplicate articles across layout sections to prevent duplicate renderings
  const renderedIds = new Set<string>();
  renderedIds.add(hero.id);

  const sideArticles = featured.filter((article) => !renderedIds.has(article.id)).slice(0, 3);
  sideArticles.forEach((a) => renderedIds.add(a.id));

  const followArticles = latest.filter((article) => !renderedIds.has(article.id)).slice(0, 4);
  followArticles.forEach((a) => renderedIds.add(a.id));

  const selectionArticles = featured.filter((article) => !renderedIds.has(article.id)).slice(0, 4);
  selectionArticles.forEach((a) => renderedIds.add(a.id));

  const rubricArticles = (await getArticlesByCategory(hero.category)).filter((article) => !renderedIds.has(article.id)).slice(0, 3);
  rubricArticles.forEach((a) => renderedIds.add(a.id));


  const rubricHighlights = rubricArticles.length > 0 ? rubricArticles : featured.filter((article) => !renderedIds.has(article.id)).slice(0, 3);
  rubricHighlights.forEach((a) => renderedIds.add(a.id));

  const latestNewsArticles = latest.filter((article) => !renderedIds.has(article.id)).slice(0, 4);
  latestNewsArticles.forEach((a) => renderedIds.add(a.id));

  const trendingArticles = trending.filter((article) => !renderedIds.has(article.id)).slice(0, 3);
  trendingArticles.forEach((a) => renderedIds.add(a.id));

  const liveArticles = live.filter((article) => !renderedIds.has(article.id)).slice(0, 4);
  liveArticles.forEach((a) => renderedIds.add(a.id));

  return (
    <Container className="space-y-[var(--space-section)] py-[var(--space-page-y)]">
      <AnalyticsBeacon eventType="page_view" pagePath="/" category={hero.category} />
      
      {/* Top Banner Placement */}
      <AdSlot slot="homepage_top" pagePath="/" />

      <HomeHero hero={hero} sideArticles={sideArticles} />

      {followArticles.length > 0 && (
        <FeaturedArticles articles={followArticles} title="À suivre" />
      )}

      {selectionArticles.length > 0 && (
        <FeaturedArticles articles={selectionArticles} title="La sélection essentielle" />
      )}

      <AdSlot slot="homepage_middle" pagePath="/" />

      {(latestNewsArticles.length > 0 || rubricHighlights.length > 0 || trendingArticles.length > 0) && (
        <div className="grid gap-8 md:gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,0.9fr)]">
          {latestNewsArticles.length > 0 && (
            <LatestNews articles={latestNewsArticles} />
          )}

          {rubricHighlights.length > 0 && (
            <section>
              <h2 className="mb-4 text-xl font-semibold text-neutral-950 sm:text-2xl">Focus Rubriques</h2>
              <div className="grid gap-4">
                {rubricHighlights.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            </section>
          )}

          {trendingArticles.length > 0 && (
            <TrendingTopics articles={trendingArticles} />
          )}
        </div>
      )}

      <div className="grid gap-8 md:gap-10 lg:grid-cols-1">
        {liveArticles.length > 0 && (
          <LiveFeed articles={liveArticles} />
        )}
      </div>
    </Container>
  );
}
