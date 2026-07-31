import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/ad-slot";
import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { ArticleMeta } from "@/components/article/article-meta";
import { CategoryBadge } from "@/components/article/category-badge";
import { EditorialBadge } from "@/components/article/editorial-badge";
import { ArticleImage } from "@/components/media/article-image";
import { BreakingTicker } from "@/components/home/breaking-ticker";
import { CategoryBlock } from "@/components/home/category-block";
import { HomepageSidebar } from "@/components/home/homepage-sidebar";
import { HomepageStoryCard } from "@/components/home/homepage-story-card";
import { MobileBottomNav } from "@/components/home/mobile-bottom-nav";
import { TrendingStrip } from "@/components/home/trending-strip";
import { SearchBox } from "@/components/layout/search-box";
import { Container } from "@/components/ui/container";
import { OFFICIAL_CATEGORIES } from "@/config/categories";
import { getArticleImage, getUniqueArticleImages } from "@/lib/article-image";
import { routes } from "@/lib/routes";
import { getArticlesByCategory, getFeaturedArticles, getHomeHeroArticle, getLatestArticles, getTimelineItems, getTrendingArticles } from "@/services/articles.service";
import Link from "next/link";

const SITE_NAME = "Bobo News";
const SITE_TAGLINE = "Le média pour tous";

export async function generateMetadata(): Promise<Metadata> {
  const hero = await getHomeHeroArticle();
  return {
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: "L’actualité essentielle, fiable et indépendante. France, international, politique, tech, sport, science et culture.",
    openGraph: { title: SITE_NAME, description: "L’actualité essentielle, fiable et indépendante.", images: hero ? [{ url: getArticleImage(hero).src, alt: hero.title, width: 1200, height: 720 }] : undefined },
    twitter: { card: "summary_large_image", images: hero ? [getArticleImage(hero).src] : undefined },
  };
}

export default async function HomePage() {
  const [hero, featured, latest, live, trending, categoryResults] = await Promise.all([
    getHomeHeroArticle(),
    getFeaturedArticles(12),
    getLatestArticles(12),
    getTimelineItems(10),
    getTrendingArticles(6),
    Promise.all(OFFICIAL_CATEGORIES.map(async (category) => [category.slug, await getArticlesByCategory(category.slug)] as const)),
  ]);

  if (!hero) {
    return <Container className="py-24"><AnalyticsBeacon eventType="page_view" pagePath="/" /><section className="rounded-2xl border border-neutral-200 bg-neutral-50 p-10 text-center"><h1 className="text-2xl font-bold text-neutral-950">Aucun article complet disponible pour le moment.</h1></section></Container>;
  }

  const displayArticles = getUniqueArticleImages([
    hero,
    ...featured,
    ...latest,
    ...live,
    ...trending,
    ...categoryResults.flatMap(([, articles]) => articles),
  ]);
  const displayById = new Map(displayArticles.map((article) => [article.id, article]));
  const display = (article: typeof hero) => displayById.get(article.id) ?? article;
  const displayHero = display(hero);
  const displayFeatured = featured.map(display);
  const displayLatest = latest.map(display);
  const displayLive = live.map(display);
  const displayTrending = trending.map(display);
  const displayCategoryResults = categoryResults.map(([slug, articles]) => [slug, articles.map(display)] as const);
  for (const collection of [[hero], featured, latest, live, trending, ...categoryResults.map(([, articles]) => articles)]) {
    for (const article of collection) {
      const unique = displayById.get(article.id);
      if (unique) Object.assign(article, unique);
    }
  }

  const sideArticles = displayFeatured.filter((article) => article.id !== displayHero.id).slice(0, 3);
  const categoryMap = new Map(displayCategoryResults);
  const featuredPool = displayFeatured.filter((article) => article.id !== displayHero.id && !sideArticles.some((side) => side.id === article.id));
  const mosaic = [...featuredPool, ...displayLatest].filter((article, index, list) => list.findIndex((candidate) => candidate.id === article.id) === index).slice(0, 8);
  const breaking = displayLive.length ? displayLive : displayLatest;
  const topCategories = OFFICIAL_CATEGORIES.map((category) => ({ category, articles: (categoryMap.get(category.slug) ?? []).slice(0, 4) })).filter((item) => item.articles.length);

  return <>
    <main id="main-content" className="homepage-shell">
      <AnalyticsBeacon eventType="page_view" pagePath="/" category={hero.category} />
      <Container className="homepage-container py-5 sm:py-8 lg:py-10">
        <AdSlot slot="homepage_top" pagePath="/" className="homepage-ad" />
        <nav className="homepage-filter-bar" aria-label="Explorer l’actualité"><SearchBox /><div className="homepage-filter-bar__chips"><Link href="/actualites?sort=latest" className="homepage-filter-chip homepage-filter-chip--active">À la une</Link><Link href="/actualites?sort=latest" className="homepage-filter-chip">Dernières</Link><Link href="/actualites?sort=popular" className="homepage-filter-chip">Les plus lus</Link><Link href="/actualites?type=video" className="homepage-filter-chip">Vidéos</Link>{OFFICIAL_CATEGORIES.map((category) => <Link key={category.slug} href={`/categories/${category.slug}`} className="homepage-filter-chip">{category.label}</Link>)}</div></nav>

        <section className="homepage-hero" aria-labelledby="home-hero-title">
          <div className="homepage-hero__main">
            <div className="relative overflow-hidden rounded-2xl"><ArticleImage src={hero.imageUrl} alt={hero.imageAlt ?? hero.title} category={hero.category} imageKind={hero.imageKind} imageCredit={hero.imageCredit} imageSource={hero.imageSource} ratio="hero" priority id={hero.id} slug={hero.slug} title={hero.title} tags={hero.tags} className="homepage-hero__image" /></div>
            <div className="homepage-hero__copy"><div className="flex flex-wrap items-center gap-2"><CategoryBadge category={hero.category} /><EditorialBadge badge={hero.badge} /></div><Link href={routes.article(hero.slug)}><h1 id="home-hero-title">{hero.title}</h1></Link><p>{hero.excerpt}</p><div className="homepage-hero__meta"><ArticleMeta article={hero} showCategory={false} /><span>Par la rédaction de Bobo News</span><Link href={routes.article(hero.slug)} className="homepage-cta">Lire l’article <span aria-hidden="true">→</span></Link></div></div>
          </div>
          <aside className="homepage-hero__side" aria-label="À la une"><div className="homepage-hero__side-head"><span>À la une</span><span className="homepage-live-dot">● Direct</span></div>{sideArticles.map((article) => <HomepageStoryCard key={article.id} article={article} variant="compact" showExcerpt={false} />)}</aside>
        </section>

        <BreakingTicker articles={breaking} />
        <TrendingStrip articles={displayTrending.length ? displayTrending : featuredPool.slice(0, 6)} />

        <div className="homepage-main-grid">
          <div className="homepage-content">
            <section className="home-section" aria-labelledby="selection-title"><div className="home-section__heading"><div><p className="home-kicker">La rédaction</p><h2 id="selection-title" className="home-section__title">La sélection essentielle</h2></div><Link href="/actualites" className="home-section__link">Toute l’actualité <span aria-hidden="true">→</span></Link></div><div className="homepage-mosaic">{mosaic.slice(0, 1).map((article) => <HomepageStoryCard key={article.id} article={article} variant="feature" />)}<div className="homepage-mosaic__small">{mosaic.slice(1, 3).map((article) => <HomepageStoryCard key={article.id} article={article} variant="compact" showExcerpt={false} />)}</div>{mosaic.slice(3, 4).map((article) => <HomepageStoryCard key={article.id} article={article} variant="medium" />)}<div className="homepage-mosaic__compact">{mosaic.slice(4, 8).map((article) => <HomepageStoryCard key={article.id} article={article} variant="compact" showExcerpt={false} />)}</div></div></section>
            <AdSlot slot="homepage_middle" pagePath="/" className="homepage-ad homepage-ad--middle" />
            {topCategories.slice(0, 2).map(({ category, articles }) => <CategoryBlock key={category.slug} category={category.slug} articles={articles} />)}
            <section className="homepage-editorial-note"><div><p className="home-kicker">Le regard Bobo News</p><h2>“L’information utile ne fait pas plus de bruit. Elle fait mieux voir.”</h2></div><p>Nous privilégions les faits, le contexte et les histoires qui restent pertinentes après le flux.</p></section>
            {topCategories.slice(2).map(({ category, articles }) => <CategoryBlock key={category.slug} category={category.slug} articles={articles} />)}
            {latest.length ? <section className="home-section"><div className="home-section__heading"><div><p className="home-kicker">En continu</p><h2 className="home-section__title">Dernières publications</h2></div></div><div className="latest-river">{latest.slice(0, 6).map((article) => <HomepageStoryCard key={article.id} article={article} variant="horizontal" />)}</div></section> : null}
          </div>
          <HomepageSidebar latest={displayLatest} trending={displayTrending.length ? displayTrending : featuredPool} />
        </div>
      </Container>
    </main>
    <MobileBottomNav />
  </>;
}
