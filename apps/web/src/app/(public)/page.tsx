import { OriginalReportages } from "@/components/home/original-reportages";
import { InstagramSection } from "@/components/home/instagram-section";
import { EphemerideCard } from "@/components/home/ephemeride-card";
import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { ArrowRight, Clock3, Search } from "lucide-react";
import { AdSlot } from "@/components/ads/ad-slot";
import { ArticleImage } from "@/components/media/article-image";
import { hasRealArticleImage } from "@/lib/article-image";
import { ArticleMeta } from "@/components/article/article-meta";
import { CategoryBadge } from "@/components/article/category-badge";
import { HomepageArticleRow } from "@/components/home/homepage-article-row";
import { PersonalizedNews, type SelectionArticle } from "@/components/home/personalized-news";
import type { Article } from "@/lib/types";
import { HomepageSidebar } from "@/components/home/homepage-sidebar";
import { Last24hStrip } from "@/components/home/last-24h-strip";
import { Container } from "@/components/ui/container";
import { OFFICIAL_CATEGORIES } from "@/config/categories";
import { routes } from "@/lib/routes";
import { getHomepageData, getLatestArticles, getRecentArticles } from "@/services/articles.service";

const SITE_NAME = "Bobo News";

export const metadata: Metadata = buildPageMetadata({
  title: "L’actualité en clair",
  description: "L'actualité essentielle, fiable et indépendante. France, international, politique, tech, sport, science et culture.",
  path: "/",
  kicker: "Vos informations 7/7 · 24/24",
});

export const dynamic = "force-dynamic";

/** Horodatage d'il y a `hours` heures (calculé à chaque requête serveur). */
function hoursAgo(hours: number) {
  return Date.now() - hours * 60 * 60 * 1000;
}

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

function toSelectionArticle(article: Article): SelectionArticle {
  const { id, slug, title, category, imageUrl, imageAlt, imageCredit, imageKind, imageSource,
    publishedAt, updatedAt, readingTime, badge, tags } = article;
  return { id, slug, title, category, imageUrl, imageAlt, imageCredit, imageKind, imageSource,
    publishedAt, updatedAt, readingTime, badge, tags };
}

function publicationTime(article: Article) {
  return Date.parse(article.publishedAt ?? "") || 0;
}

export default async function HomePage() {
  const [{ hero, featured, latest, trending, categoryResults }, recent24h, latestOverall] = await Promise.all([getHomepageData(), getRecentArticles(24), getLatestArticles(60)]);
  // Fils « dernières publications » : ordre strictement chronologique, uniquement des articles avec un vrai visuel.
  const latestWithImages = latestOverall.filter(hasRealArticleImage);
  const recentWithImages = recent24h.filter(hasRealArticleImage);

  const secondary = featured.filter((article) => article.id !== hero?.id).slice(0, 2);
  const headlineSlugs = new Set([hero?.slug, ...secondary.map(({ slug }) => slug)]);
  const eligible = categoryResults.flatMap(([, items]) => items
    .filter(({ slug }) => !headlineSlugs.has(slug))
    .sort((a, b) => publicationTime(b) - publicationTime(a))
    .slice(0, 6));
  const newest = [...new Map(eligible.map((article) => [article.slug, article])).values()]
    .sort((a, b) => publicationTime(b) - publicationTime(a));
  const trendCutoff = hoursAgo(48);
  const selection = (
    <PersonalizedNews
      topics={[...OFFICIAL_CATEGORIES]}
      articles={newest.map(toSelectionArticle)}
      trending={trending.filter((article) => !headlineSlugs.has(article.slug) && publicationTime(article) >= trendCutoff)
        .map(toSelectionArticle)}
    />
  );

  if (!hero) {
    return <>
      <div className="homepage-shell">
        <Container className="homepage-container py-10 sm:py-14">
          <section className="mb-10 max-w-3xl" aria-labelledby="homepage-fallback-title">
            <p className="text-sm font-semibold uppercase tracking-[0.08em] text-neutral-500">Bobo News</p>
            <h1 id="homepage-fallback-title" className="mt-3 text-4xl font-bold tracking-tight text-neutral-950">L&apos;actualité en clair</h1>
            <p className="mt-5 text-lg leading-8 text-neutral-700">Bobo News rassemble les faits essentiels de France et du monde et les replace dans leur contexte. Retrouvez nos rubriques {OFFICIAL_CATEGORIES.map((c) => c.label).join(", ")}, consultez les dernières publications et utilisez la recherche pour trouver un sujet précis. Notre rédaction distingue les faits confirmés, les réactions et les éléments encore incertains afin de proposer une lecture utile, claire et vérifiable.</p>
          </section>
          <EphemerideCard />
          <OriginalReportages />
          <InstagramSection />
          <Last24hStrip recent={recentWithImages} fallback={latestWithImages} />
          {selection}
          <p className="mt-6"><Link href={routes.actualites} className="font-semibold underline">Voir toute l’actualité</Link></p>
        </Container>
      </div>
    </>;
  }

  const primaryArticles = latestWithImages
    .filter((article) => article.id !== hero.id)
    .sort((a, b) => publicationTime(b) - publicationTime(a))
    .slice(0, 6);
  const essential = featured.filter((article) => article.id !== hero.id).slice(0, 4);
  const categorySections = categoryResults.filter(([, items]) => items.length).slice(0, 4);

  return <>
    <div className="homepage-shell">
      <Container className="homepage-container">
        <section
          aria-labelledby="homepage-title"
          className="my-6 grid min-w-0 items-center gap-8 rounded-3xl bg-[linear-gradient(115deg,#f8fafc,#e4edfc)] px-4 py-8 sm:my-8 sm:gap-10 sm:px-8 sm:py-12 lg:grid-cols-2 lg:px-10 lg:py-16 xl:px-14"
        >
          <div className="min-w-0">
            <p className="mb-4 text-sm font-extrabold tracking-widest text-blue-700 uppercase">Bobo News</p>
            <h1 id="homepage-title" className="text-[clamp(2.25rem,8.7vw,5rem)] leading-none font-extrabold tracking-tight text-slate-950 lg:text-[clamp(3rem,5.3vw,5rem)]">
              L’actualité,<br />
              <span className="text-blue-700">en clair.</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-700 sm:text-lg">
              Les faits et les histoires qui méritent votre attention.
            </p>
            <Link
              href={routes.podcasts}
              className="mt-6 inline-flex min-h-11 items-center gap-3 rounded-full bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 sm:px-5 sm:text-base"
            >
              Découvrir les podcasts
              <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0" />
            </Link>
          </div>
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg shadow-slate-900/10 sm:p-7">
            <h2 id="homepage-search-title" className="mb-4 text-xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Rechercher un sujet
            </h2>
            <form action="/search" role="search" aria-labelledby="homepage-search-title" className="flex">
              <label htmlFor="homepage-search" className="sr-only">Sujet ou mot-clé</label>
              <input
                id="homepage-search"
                name="q"
                type="search"
                placeholder="Sujet, mot-clé…"
                autoComplete="off"
                enterKeyHint="search"
                required
                className="h-12 min-w-0 flex-1 rounded-l-xl border border-r-0 border-slate-400 bg-white px-3 text-base text-slate-950 placeholder:text-slate-600 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-blue-700"
              />
              <button type="submit" aria-label="Lancer la recherche" className="grid h-12 w-12 shrink-0 place-items-center rounded-r-xl bg-blue-700 text-white hover:bg-blue-800 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 sm:w-14">
                <Search aria-hidden="true" className="h-5 w-5" />
              </button>
            </form>
            <p className="mt-5 mb-2 text-sm font-bold text-slate-950">Sujets populaires</p>
            <ul className="flex flex-wrap gap-2">
              {["France", "International", "Technologie", "Économie"].map((tag) => (
                <li key={tag}>
                  <Link href={`/search?q=${encodeURIComponent(tag)}`} className="inline-flex min-h-11 items-center rounded-full border border-slate-400 px-3 text-sm font-medium text-slate-800 hover:border-blue-700 hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
                    {tag}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <EphemerideCard />

        <OriginalReportages />
        <InstagramSection />
        <Last24hStrip recent={recentWithImages} fallback={latestWithImages} />

        <AdSlot slot="homepage_top" pagePath="/" className="homepage-ad homepage-ad--top" />

        <section className="homepage-hero-new" aria-labelledby="hero-story-title">
          <Link href={routes.article(hero.slug)} className="homepage-hero-new__media"><ArticleImage src={hero.imageUrl} alt={hero.imageAlt ?? hero.title} category={hero.category} imageKind={hero.imageKind} imageCredit={hero.imageCredit} imageSource={hero.imageSource} ratio="hero" priority className="homepage-hero-new__image-wrapper" id={hero.id} slug={hero.slug} title={hero.title} tags={hero.tags} /></Link>
          <div className="homepage-hero-new__copy"><CategoryBadge category={hero.category} /><Link href={routes.article(hero.slug)}><h2 id="hero-story-title">{hero.title}</h2></Link><p>{hero.excerpt}</p><div className="homepage-hero-new__meta"><ArticleMeta article={hero} showCategory={false} /><span>Par la rédaction Bobo News</span><Link href={routes.article(hero.slug)} className="homepage-read-link">Lire l’article <ArrowRight aria-hidden="true" /></Link></div></div>
        </section>

        <AdSlot slot="homepage_after_hero" pagePath="/" className="homepage-ad" />

        <section className="homepage-secondary-stories" aria-labelledby="secondary-stories-title">
          <div className="homepage-section__header homepage-section__header--compact"><h2 id="secondary-stories-title">À la une aussi</h2><Link href="/actualites">Tout voir <ArrowRight aria-hidden="true" /></Link></div>
          <div className="homepage-secondary-stories__grid">{secondary.map((article) => <HomepageArticleRow key={article.id} article={article} variant="compact" />)}</div>
        </section>

        {selection}

        <div className="homepage-main-grid">
          <div className="homepage-content">
            <section className="homepage-section" aria-labelledby="latest-title"><div className="homepage-section__header"><div><p className="homepage-section__eyebrow">Le fil éditorial</p><h2 id="latest-title">Dernières publications</h2></div><Link href="/actualites">Tout voir <ArrowRight aria-hidden="true" /></Link></div><div className="homepage-latest-grid">{primaryArticles.map((article, index) => <HomepageArticleRow key={article.id} article={article} priority={index < 2} variant={index === 0 ? "default" : "compact"} />)}</div></section>
            <AdSlot slot="homepage_middle" pagePath="/" className="homepage-ad" />
            <section className="homepage-section homepage-essential" aria-labelledby="essential-title"><div className="homepage-section__header"><div><p className="homepage-section__eyebrow">À garder sous la main</p><h2 id="essential-title">La sélection essentielle</h2></div><Link href="/actualites?sort=popular">Les plus lus <ArrowRight aria-hidden="true" /></Link></div><div className="homepage-essential__grid">{essential.map((article) => <article key={article.id} className="homepage-essential-card"><Link href={routes.article(article.slug)}><ArticleImage src={article.imageUrl} alt={article.imageAlt ?? article.title} category={article.category} imageKind={article.imageKind} imageCredit={article.imageCredit} imageSource={article.imageSource} ratio="featured" id={article.id} slug={article.slug} title={article.title} tags={article.tags} /></Link><div><CategoryBadge category={article.category} /><Link href={routes.article(article.slug)}><h3>{article.title}</h3></Link><p><Clock3 aria-hidden="true" /> {article.readingTime} min de lecture</p></div></article>)}</div></section>
            {categorySections.map(([category, articles], index) => <Fragment key={category}>{index === 1 ? <AdSlot slot="homepage_in_feed" pagePath="/" className="homepage-ad" /> : null}<section className="homepage-section homepage-category-section" aria-labelledby={`home-category-${category}`}><div className="homepage-section__header"><div><p className="homepage-section__eyebrow">Rubrique</p><h2 id={`home-category-${category}`}>{OFFICIAL_CATEGORIES.find((item) => item.slug === category)?.label ?? category}</h2></div><Link href={routes.category(category)}>Voir la rubrique <ArrowRight aria-hidden="true" /></Link></div><div className="homepage-category-layout"><HomepageArticleRow article={articles[0]} /><div className="homepage-category-list">{articles.slice(1, 4).map((article) => <HomepageArticleRow key={article.id} article={article} variant="compact" />)}</div></div></section></Fragment>)}
          </div>
          <HomepageSidebar latest={latest} trending={trending.length ? trending : featured} ad={<AdSlot slot="homepage_sidebar" pagePath="/" />} stickyAd={<AdSlot slot="homepage_sidebar_2" pagePath="/" />} />
        </div>
        <AdSlot slot="homepage_bottom" pagePath="/" className="homepage-ad" />
      </Container>
    </div>
  </>;
}
