import type { Metadata } from "next";
import { Suspense } from "react";
import { BreakingNews } from "@/components/BreakingNews";
import { Hero } from "@/components/Hero";
import { Newsletter } from "@/components/Newsletter";
import { NewsCardSkeleton } from "@/components/NewsCard";
import { NewsGrid, NewsGridSkeleton } from "@/components/NewsGrid";
import { Sidebar } from "@/components/Sidebar";
import { TrendingTopics } from "@/components/TrendingTopics";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";
import { getGoogleNewsDigest } from "@/lib/googleNews";
import { getOrGenerateArticleImage } from "@/lib/articleImageCache";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Bobo News — L'actualité essentielle",
    description:
      "Média numérique français premium. Tech, IA, Business, Politique, Science et Culture — sourcé, vérifié, lisible.",
    alternates: { canonical: "/" },
    openGraph: {
      title: "Bobo News — L'actualité essentielle",
      description: "L'actualité essentielle, sourcée et vérifiée.",
      type: "website",
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: "Bobo News",
      description: "L'actualité essentielle, sourcée et vérifiée.",
    },
  };
}

export default async function HomePage() {
  const digest = await getGoogleNewsDigest();
  const hero = digest.hero;
  const breakingHero = digest.breaking[0] ?? null;
  const breakingBg = breakingHero
    ? await getOrGenerateArticleImage(breakingHero.slug, breakingHero.title, breakingHero.category, breakingHero.image)
    : null;

  const jsonLd = hero
    ? {
        "@context": "https://schema.org",
        "@type": "NewsArticle",
        headline: hero.title,
        description: hero.description,
        image: hero.image,
        datePublished: hero.publishedAt,
        dateModified: digest.generatedAt,
        author: { "@type": "Organization", name: hero.author ?? hero.source },
        publisher: { "@type": "Organization", name: "Bobo News", logo: { "@type": "ImageObject", url: "/favicon-96x96.png" } },
        mainEntityOfPage: hero.link,
      }
    : { "@context": "https://schema.org", "@type": "WebSite", name: "Bobo News", url: "/" };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <MediaNavbar />

      <main className="min-h-screen bg-white" id="main-content">
        {digest.fromCache && (
          <div className="border-b border-amber-100 bg-amber-50" role="status">
            <div className="mx-auto max-w-[1400px] px-4 py-2.5 md:px-8">
              <p className="text-[13px] font-[600] text-amber-700">
                Flux temporairement inaccessible — dernière édition affichée.
              </p>
            </div>
          </div>
        )}

        {hero ? (
          <div className="mx-auto max-w-[1400px] px-4 md:px-8">

            {/* ① Hero — plein écran, immersif */}
            <div className="py-0">
              <Hero
                article={hero}
                relatedArticles={digest.articles.filter((a) => a.id !== hero.id).slice(0, 3)}
              />
            </div>

            {/* ② Breaking ticker */}
            <div className="mt-6">
              <BreakingNews articles={digest.breaking} backgroundImage={breakingBg ?? undefined} />
            </div>

            {/* ③ Trending topics */}
            <div className="mt-4">
              <TrendingTopics topics={digest.trendingTopics} />
            </div>

            {/* ④ Contenu principal + sidebar */}
            <div className="mt-10 grid gap-10 pb-24 xl:grid-cols-[minmax(0,1fr)_360px] lg:pb-16">

              {/* Grille variée */}
              <div className="min-w-0">
                <Suspense fallback={<NewsGridSkeleton />}>
                  <NewsGrid articles={digest.articles.filter((a) => a.id !== hero.id)} />
                </Suspense>
              </div>

              {/* Sidebar */}
              <Sidebar
                mostRead={digest.articles}
                latest={digest.latest}
                trends={digest.articles.filter((a) => a.score >= 90)}
                topSources={digest.topSources}
                tags={digest.trendingTopics}
              />
            </div>

            {/* ⑤ Newsletter */}
            <div className="pb-16">
              <Newsletter />
            </div>

          </div>
        ) : (
          <div className="flex min-h-[60vh] items-center justify-center px-4">
            <div className="max-w-lg text-center">
              <p className="text-[11px] font-[800] uppercase tracking-[0.24em] text-[#2563EB]">
                Édition indisponible
              </p>
              <h1 className="mt-3 font-serif text-[42px] font-[400] leading-tight text-[#0F172A]">
                Aucune actualité à afficher
              </h1>
              <p className="mx-auto mt-4 max-w-sm text-[16px] text-[#94A3B8]">
                Le flux RSS Google News France ne renvoie aucun article pour le moment. Réessayez dans quelques minutes.
              </p>
            </div>
          </div>
        )}
      </main>

      <EditorialFooter />
      <BottomNavigation />
    </>
  );
}
