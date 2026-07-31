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
import { SearchBox } from "@/components/layout/search-box";
import { Container } from "@/components/ui/container";
import { OFFICIAL_CATEGORIES } from "@/config/categories";
import { getArticleImage } from "@/lib/article-image";
import { routes } from "@/lib/routes";
import { getArticlesByCategory, getFeaturedArticles, getHomeHeroArticle, getLatestArticles, getTrendingArticles } from "@/services/articles.service";

const SITE_NAME = "Bobo News";

export async function generateMetadata(): Promise<Metadata> {
  const hero = await getHomeHeroArticle();
  return {
    title: `${SITE_NAME} — L’actualité en clair`,
    description: "L’actualité essentielle, fiable et indépendante. France, international, politique, tech, sport, science et culture.",
    openGraph: { title: SITE_NAME, description: "L’actualité essentielle, fiable et indépendante.", images: hero ? [{ url: getArticleImage(hero).src, alt: hero.title, width: 1200, height: 720 }] : undefined },
    twitter: { card: "summary_large_image", images: hero ? [getArticleImage(hero).src] : undefined },
  };
}

export default async function HomePage() {
  const [hero, featured, latest, trending, categoryResults] = await Promise.all([
    getHomeHeroArticle(),
    getFeaturedArticles(10),
    getLatestArticles(12),
    getTrendingArticles(6),
    Promise.all(OFFICIAL_CATEGORIES.map(async (category) => [category.slug, await getArticlesByCategory(category.slug)] as const)),
  ]);

  if (!hero) {
    return <Container className="homepage-empty"><AnalyticsBeacon eventType="page_view" pagePath="/" /><h1>Aucun article complet disponible pour le moment.</h1><Link href="/actualites">Explorer les rubriques <ArrowRight aria-hidden="true" /></Link></Container>;
  }

  const all = [hero, ...featured, ...latest, ...trending, ...categoryResults.flatMap(([, items]) => items)];
  const unique = Array.from(new Map(all.map((article) => [article.id, article])).values());
  const primaryArticles = unique.filter((article) => article.id !== hero.id).slice(0, 8);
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
          <Link href={routes.article(hero.slug)} className="homepage-hero-new__media"><ArticleImage src={hero.imageUrl} alt={hero.imageAlt ?? hero.title} category={hero.category} imageKind={hero.imageKind} imageCredit={hero.imageCredit} imageSource={hero.imageSource} ratio="hero" priority id={hero.id} slug={hero.slug} title={hero.title} tags={hero.tags} /></Link>
          <div className="homepage-hero-new__copy"><CategoryBadge category={hero.category} /><Link href={routes.article(hero.slug)}><h2 id="hero-story-title">{hero.title}</h2></Link><p>{hero.excerpt}</p><div className="homepage-hero-new__meta"><ArticleMeta article={hero} showCategory={false} /><span>Par la rédaction Bobo News</span><Link href={routes.article(hero.slug)} className="homepage-read-link">Lire l’article <ArrowRight aria-hidden="true" /></Link></div></div>
        </section>

        <div className="homepage-main-grid">
          <div className="homepage-content">
            <section className="homepage-section" aria-labelledby="latest-title"><div className="homepage-section__header"><div><p className="homepage-section__eyebrow">Le fil éditorial</p><h2 id="latest-title">Dernières publications</h2></div><Link href="/actualites">Tout voir <ArrowRight aria-hidden="true" /></Link></div><div className="homepage-article-list">{primaryArticles.map((article, index) => <HomepageArticleRow key={article.id} article={article} priority={index < 2} />)}</div></section>
            <AdSlot slot="homepage_middle" pagePath="/" className="homepage-ad" />
            <section className="homepage-section homepage-essential" aria-labelledby="essential-title"><div className="homepage-section__header"><div><p className="homepage-section__eyebrow">À garder sous la main</p><h2 id="essential-title">La sélection essentielle</h2></div><Link href="/actualites?sort=popular">Les plus lus <ArrowRight aria-hidden="true" /></Link></div><div className="homepage-essential__grid">{essential.map((article) => <article key={article.id} className="homepage-essential-card"><Link href={routes.article(article.slug)}><ArticleImage src={article.imageUrl} alt={article.imageAlt ?? article.title} category={article.category} imageKind={article.imageKind} imageCredit={article.imageCredit} imageSource={article.imageSource} ratio="featured" id={article.id} slug={article.slug} title={article.title} tags={article.tags} /></Link><div><CategoryBadge category={article.category} /><Link href={routes.article(article.slug)}><h3>{article.title}</h3></Link><p><Clock3 aria-hidden="true" /> {article.readingTime} min de lecture</p></div></article>)}</div></section>
            {categorySections.map(([category, articles]) => <section key={category} className="homepage-section homepage-category-section" aria-labelledby={`home-category-${category}`}><div className="homepage-section__header"><div><p className="homepage-section__eyebrow">Rubrique</p><h2 id={`home-category-${category}`}>{OFFICIAL_CATEGORIES.find((item) => item.slug === category)?.label ?? category}</h2></div><Link href={routes.category(category)}>Voir la rubrique <ArrowRight aria-hidden="true" /></Link></div><div className="homepage-category-list">{articles.slice(0, 3).map((article) => <HomepageArticleRow key={article.id} article={article} />)}</div></section>)}
          </div>
          <HomepageSidebar latest={latest} trending={trending.length ? trending : featured} />
        </div>
        <section id="newsletter" className="homepage-newsletter" aria-labelledby="homepage-newsletter-title"><div><p className="homepage-section__eyebrow">Le rendez-vous Bobo News</p><h2 id="homepage-newsletter-title">Comprendre l’essentiel, avant le bruit.</h2><p>Une sélection éditoriale courte, claire et sans remplissage.</p></div><form action="/#newsletter" method="post"><label className="sr-only" htmlFor="homepage-newsletter-email">Votre adresse e-mail</label><input id="homepage-newsletter-email" name="email" type="email" required placeholder="vous@exemple.fr" /><button type="submit">S’inscrire <ArrowRight aria-hidden="true" /></button></form></section>
      </Container>
    </main>
    <MobileBottomNav />
  </>;
}
