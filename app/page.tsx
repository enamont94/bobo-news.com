import type { Metadata } from "next";
import { Suspense } from "react";
import { BreakingNews } from "@/components/BreakingNews";
import { CategorySection } from "@/components/CategorySection";
import { Hero } from "@/components/Hero";
import { LatestNews } from "@/components/LatestNews";
import { Newsletter } from "@/components/Newsletter";
import { NewsCardSkeleton } from "@/components/NewsCard";
import { NewsGrid } from "@/components/NewsGrid";
import { Sidebar } from "@/components/Sidebar";
import { TrendingTopics } from "@/components/TrendingTopics";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";
import { getGoogleNewsDigest } from "@/lib/googleNews";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Bobo News — L'actualité essentielle",
    description:
      "Média numérique français premium. Tech, IA, Business, Politique, Science et Culture — sourcé, vérifié, lisible.",
    alternates: { canonical: "/" },
    openGraph: {
      title: "Bobo News — L'actualité essentielle",
      description: "Une édition éditoriale générée depuis Google News France, enrichie et sourcée.",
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

function GridFallback() {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label="Chargement des articles">
      {Array.from({ length: 6 }, (_, i) => <NewsCardSkeleton key={i} />)}
    </div>
  );
}

export default async function HomePage() {
  const digest = await getGoogleNewsDigest();
  const hero = digest.hero;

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
        {/* Cache warning */}
        {digest.fromCache && (
          <div className="border-b border-amber-100 bg-amber-50" role="status">
            <div className="mx-auto max-w-[1400px] px-4 py-2.5 md:px-8">
              <p className="text-[13px] font-[600] text-amber-700">
                Le flux RSS est temporairement inaccessible. La dernière édition disponible est affichée.
              </p>
            </div>
          </div>
        )}

        {hero ? (
          <div className="mx-auto max-w-[1400px] space-y-10 px-4 py-8 pb-32 md:px-8 lg:pb-10">
            {/* Hero */}
            <Hero article={hero} relatedArticles={digest.articles.filter((a) => a.id !== hero.id).slice(0, 3)} />

            {/* Breaking ticker */}
            <BreakingNews articles={digest.breaking} />

            {/* Trending tags */}
            <TrendingTopics topics={digest.trendingTopics} />

            {/* Main layout: content + sidebar */}
            <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_380px]">
              {/* Content */}
              <div className="min-w-0 space-y-14">
                <Suspense fallback={<GridFallback />}>
                  <NewsGrid articles={digest.articles.filter((a) => a.id !== hero.id)} />
                </Suspense>

                <LatestNews articles={digest.latest} />

                {digest.sections.map((section) => (
                  <CategorySection
                    key={section.category}
                    articles={section.articles}
                    category={section.category}
                  />
                ))}

                <Newsletter />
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
          </div>
        ) : (
          <div className="flex min-h-[60vh] items-center justify-center px-4">
            <div className="max-w-lg text-center">
              <p className="text-[11px] font-[800] uppercase tracking-[0.24em] text-[#2563EB]">
                Édition indisponible
              </p>
              <h1 className="mt-3 text-[42px] font-[800] leading-tight text-[#0F172A]">
                Aucune actualité à afficher
              </h1>
              <p className="mx-auto mt-4 max-w-sm text-[16px] text-[#94A3B8]">
                Le flux RSS Google News France ne renvoie aucun article exploitable pour le moment. Réessayez dans quelques minutes.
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
