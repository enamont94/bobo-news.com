import { AdSlot } from "@/components/ads/ad-slot";
import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { ArticleCard } from "@/components/article/article-card";
import { Container } from "@/components/ui/container";
import { DossierSection } from "@/components/home/dossier-section";
import { FeaturedArticles } from "@/components/home/featured-articles";
import { FeaturedVideos } from "@/components/home/featured-videos";
import { HomeHero } from "@/components/home/home-hero";
import { LatestNews } from "@/components/home/latest-news";
import { LiveFeed } from "@/components/home/live-feed";
import { TrendingTopics } from "@/components/home/trending-topics";
import { dossiers, getCategoryDossiers } from "@/data/mock-dossiers";
import { videos } from "@/data/mock-videos";
import {
  getArticlesByCategory,
  getFeaturedArticles,
  getHomeHeroArticle,
  getInProgressArticles,
  getLatestArticles,
  getTimelineItems,
  getTrendingArticles,
} from "@/services/articles.service";

export default async function HomePage() {
  const [hero, featured, latest, live, trending] = await Promise.all([
    getHomeHeroArticle(),
    getFeaturedArticles(6),
    getLatestArticles(6),
    getTimelineItems(6),
    getTrendingArticles(3),
  ]);

  if (!hero) {
    const inProgress = await getInProgressArticles();
    return (
      <Container className="space-y-[var(--space-section)] py-[var(--space-page-y)]">
        <AnalyticsBeacon eventType="page_view" pagePath="/" />
        <section className="space-y-4 text-center">
          <h1 className="text-3xl font-bold text-neutral-950">
            Bienvenue sur Bobo News
          </h1>
          <p className="mx-auto max-w-xl text-lg text-neutral-600">
            Nos équipes préparent actuellement les premiers articles complets.
            Revenez bient&ocirc;t pour découvrir notre sélection d&apos;actualités.
          </p>
        </section>
        {inProgress.length > 0 && (
          <section>
            <h2 className="mb-4 text-xl font-semibold text-neutral-950 sm:text-2xl">
              En cours d&apos;enrichissement
            </h2>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]">
              {inProgress.map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          </section>
        )}
        <FeaturedVideos videos={videos} />
        <DossierSection dossiers={dossiers} />
        <AdSlot slot="homepage_top" pagePath="/" />
      </Container>
    );
  }

  const sideArticles = featured.filter((article) => article.id !== hero.id).slice(0, 3);
  const followArticles = latest.filter((article) => article.id !== hero.id).slice(0, 4);
  const rubricArticles = (await getArticlesByCategory(hero.category)).filter((article) => article.id !== hero.id).slice(0, 3);
  const rubriques = getCategoryDossiers(hero.category);
  const rubricHighlights = rubricArticles.length > 0 ? rubricArticles : featured.filter((article) => article.id !== hero.id).slice(0, 3);

  return (
    <Container className="space-y-[var(--space-section)] py-[var(--space-page-y)]">
      <AnalyticsBeacon eventType="page_view" pagePath="/" category={hero.category} />
      <HomeHero hero={hero} sideArticles={sideArticles} />
      <FeaturedArticles articles={followArticles} title="À suivre" />
      <FeaturedArticles articles={featured} />
      <AdSlot slot="homepage_middle" pagePath="/" />
      <div className="grid gap-8 md:gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <LatestNews articles={latest.slice(0, 4)} />
        <section>
          <h2 className="mb-4 text-xl font-semibold text-neutral-950 sm:text-2xl">Rubriques</h2>
          <div className="grid gap-4">
            {rubricHighlights
              .slice(0, 3)
              .map((article) => (
                <ArticleCard key={article.id} article={article} />
              ))}
          </div>
        </section>
        <TrendingTopics articles={trending} />
      </div>
      <div className="grid gap-8 md:gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <FeaturedVideos videos={videos} />
        <LiveFeed articles={live} />
      </div>
      <DossierSection dossiers={rubriques} />
      <AdSlot slot="homepage_top" pagePath="/" />
    </Container>
  );
}
