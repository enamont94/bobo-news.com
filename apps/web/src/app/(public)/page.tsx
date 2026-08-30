import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock3, Sparkles } from "lucide-react";
import { AdSlot } from "@/components/ads/ad-slot";
import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { ArticleImage } from "@/components/media/article-image";
import { ArticleMeta } from "@/components/article/article-meta";
import { CategoryBadge } from "@/components/article/category-badge";
import { HomepageArticleRow } from "@/components/home/homepage-article-row";
import { HomepageSidebar } from "@/components/home/homepage-sidebar";
import { MobileBottomNav } from "@/components/home/mobile-bottom-nav";
import { NewsFeed } from "@/components/news/news-feed";
import { SearchBox } from "@/components/layout/search-box";
import { Container } from "@/components/ui/container";
import { OFFICIAL_CATEGORIES } from "@/config/categories";
import { routes } from "@/lib/routes";
import { getArticlesByCategory, getFeaturedArticles, getHomeHeroArticle, getLatestArticles, getTrendingArticles } from "@/services/articles.service";

const SITE_NAME = "Bobo News";

export const metadata: Metadata = {
  title: `${SITE_NAME} - L'actualité en clair`,
  description: "L'actualité essentielle, fiable et indépendante. France, international, politique, tech, sport, science et culture.",
  alternates: { canonical: "https://bobo-news.com/" },
  openGraph: {
    type: "website",
    url: "https://bobo-news.com/",
    title: SITE_NAME,
    description: "L'actualité essentielle, fiable et indépendante.",
    images: [{ url: "/og/bobo-news-og.svg", width: 1200, height: 630, alt: "Bobo News" }],
  },
};

export const dynamic = "force-dynamic";

async function generateHomeMetadataReference(): Promise<Metadata> {
  return {
    alternates: { canonical: "https://bobo-news.com/" },
    title: `${SITE_NAME} — L’actualité en clair`,
    description: "L’actualité essentielle, fiable et indépendante. France, international, politique, tech, sport, science et culture.",
    openGraph: { title: SITE_NAME, description: "L’actualité essentielle, fiable et indépendante." },
    twitter: { card: "summary" },
  };
}

void generateHomeMetadataReference;

export default async function HomePage() {
  const [hero, featured, latest, trending, categoryResults] = await Promise.all([
    getHomeHeroArticle(),
    getFeaturedArticles(10),
    getLatestArticles(12),
    getTrendingArticles(6),
    Promise.all(OFFICIAL_CATEGORIES.map(async (category) => [category.slug, await getArticlesByCategory(category.slug)] as const)),
  ]);

  if (!hero) {
    return <>
      <main id="main-content" className="homepage-shell">
        <AnalyticsBeacon eventType="page_view" pagePath="/" />
        <Container className="homepage-container py-10 sm:py-14">
          <section className="mb-10 max-w-3xl" aria-labelledby="homepage-fallback-title">
            <p className="text-sm font-semibold uppercase tracking-[0.08em] text-neutral-500">Bobo News</p>
            <h1 id="homepage-fallback-title" className="mt-3 text-4xl font-bold tracking-tight text-neutral-950">L&apos;actualité en clair</h1>
            <p className="mt-5 text-lg leading-8 text-neutral-700">Bobo News rassemble les faits essentiels de France et du monde et les replace dans leur contexte. Retrouvez nos rubriques France, International, Politique, Économie, Tech, Sport, Science et Culture, consultez les dernières publications et utilisez la recherche pour trouver un sujet précis. Notre rédaction distingue les faits confirmés, les réactions et les éléments encore incertains afin de proposer une lecture utile, claire et vérifiable.</p>
          </section>
          <NewsFeed />
        </Container>
      </main>
      <MobileBottomNav />
    </>;
  }

  const all = [hero, ...featured, ...latest, ...trending, ...categoryResults.flatMap(([, items]) => items)];
  const unique = Array.from(new Map(all.map((article) => [article.id, article])).values());
  const primaryArticles = unique.filter((article) => article.id !== hero.id).slice(0, 6);
  const essential = featured.filter((article) => article.id !== hero.id).slice(0, 4);
  const categorySections = categoryResults.filter(([, items]) => items.length).slice(0, 4);

  return <>
    <main id="main-content" className="homepage-shell">
      <AnalyticsBeacon eventType="page_view" pagePath="/" category={hero.category} />
      <Container className="homepage-container">
        <section className="homepage-intro" aria-labelledby="homepage-title">
          <div className="homepage-intro__copy"><p className="homepage-intro__eyebrow"><Sparkles aria-hidden="true" /> Le média pour tous</p><h1 id="homepage-title">L’actualité,<br /><em>en clair.</em></h1><p>Les faits, le contexte et les histoires qui méritent votre attention. Une lecture plus simple du monde qui nous entoure.</p></div>
          <div className="homepage-intro__tools"><SearchBox /><p>À la recherche d’un sujet précis ?</p><div className="homepage-popular-tags"><span>Sujets populaires</span>{["France", "International", "Technologie", "Économie"].map((tag) => <Link key={tag} href={`/search?q=${encodeURIComponent(tag)}`}>{tag}</Link>)}</div></div>
        </section>

        <section className="homepage-hero-new" aria-labelledby="hero-story-title">
          <Link href={routes.article(hero.slug)} className="homepage-hero-new__media"><ArticleImage src={hero.imageUrl} alt={hero.imageAlt ?? hero.title} category={hero.category} imageKind={hero.imageKind} imageCredit={hero.imageCredit} imageSource={hero.imageSource} ratio="hero" priority className="homepage-hero-new__image-wrapper" id={hero.id} slug={hero.slug} title={hero.title} tags={hero.tags} /></Link>
          <div className="homepage-hero-new__copy"><CategoryBadge category={hero.category} /><Link href={routes.article(hero.slug)}><h2 id="hero-story-title">{hero.title}</h2></Link><p>{hero.excerpt}</p><div className="homepage-hero-new__meta"><ArticleMeta article={hero} showCategory={false} /><span>Par la rédaction Bobo News</span><Link href={routes.article(hero.slug)} className="homepage-read-link">Lire l’article <ArrowRight aria-hidden="true" /></Link></div></div>
        </section>

        <section className="homepage-secondary-stories" aria-labelledby="secondary-stories-title">
          <div className="homepage-section__header homepage-section__header--compact"><h2 id="secondary-stories-title">À la une aussi</h2><Link href="/actualites">Tout voir <ArrowRight aria-hidden="true" /></Link></div>
          <div className="homepage-secondary-stories__grid">{featured.filter((article) => article.id !== hero.id).slice(0, 2).map((article) => <HomepageArticleRow key={article.id} article={article} variant="compact" />)}</div>
        </section>

        <div className="homepage-main-grid">
          <div className="homepage-content">
            <section className="homepage-section" aria-labelledby="latest-title"><div className="homepage-section__header"><div><p className="homepage-section__eyebrow">Le fil éditorial</p><h2 id="latest-title">Dernières publications</h2></div><Link href="/actualites">Tout voir <ArrowRight aria-hidden="true" /></Link></div><div className="homepage-latest-grid">{primaryArticles.map((article, index) => <HomepageArticleRow key={article.id} article={article} priority={index < 2} variant={index === 0 ? "default" : "compact"} />)}</div></section>
            <AdSlot slot="homepage_middle" pagePath="/" className="homepage-ad" />
            <section className="homepage-section homepage-essential" aria-labelledby="essential-title"><div className="homepage-section__header"><div><p className="homepage-section__eyebrow">À garder sous la main</p><h2 id="essential-title">La sélection essentielle</h2></div><Link href="/actualites?sort=popular">Les plus lus <ArrowRight aria-hidden="true" /></Link></div><div className="homepage-essential__grid">{essential.map((article) => <article key={article.id} className="homepage-essential-card"><Link href={routes.article(article.slug)}><ArticleImage src={article.imageUrl} alt={article.imageAlt ?? article.title} category={article.category} imageKind={article.imageKind} imageCredit={article.imageCredit} imageSource={article.imageSource} ratio="featured" id={article.id} slug={article.slug} title={article.title} tags={article.tags} /></Link><div><CategoryBadge category={article.category} /><Link href={routes.article(article.slug)}><h3>{article.title}</h3></Link><p><Clock3 aria-hidden="true" /> {article.readingTime} min de lecture</p></div></article>)}</div></section>
            {categorySections.map(([category, articles]) => <section key={category} className="homepage-section homepage-category-section" aria-labelledby={`home-category-${category}`}><div className="homepage-section__header"><div><p className="homepage-section__eyebrow">Rubrique</p><h2 id={`home-category-${category}`}>{OFFICIAL_CATEGORIES.find((item) => item.slug === category)?.label ?? category}</h2></div><Link href={routes.category(category)}>Voir la rubrique <ArrowRight aria-hidden="true" /></Link></div><div className="homepage-category-layout"><HomepageArticleRow article={articles[0]} /><div className="homepage-category-list">{articles.slice(1, 4).map((article) => <HomepageArticleRow key={article.id} article={article} variant="compact" />)}</div></div></section>)}
          </div>
          <HomepageSidebar latest={latest} trending={trending.length ? trending : featured} />
        </div>
      </Container>
    </main>
    <MobileBottomNav />
  </>;
}
