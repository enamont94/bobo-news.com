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
import { getGoogleNewsDigest } from "@/lib/googleNews";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Bobo News - Actualité française en continu",
    description: "Une édition premium construite depuis Google News France, avec classement éditorial, tendances, sources et dernières actualités.",
    alternates: {
      canonical: "/",
    },
    openGraph: {
      title: "Bobo News - Actualité française en continu",
      description: "Le signal éditorial essentiel extrait du flux Google News France.",
      type: "website",
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: "Bobo News - Actualité française en continu",
      description: "Dernières actualités, breaking news, tendances et sources majeures.",
    },
  };
}

function GridFallback() {
  return (
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-label="Chargement des articles">
      {Array.from({ length: 6 }, (_, index) => (
        <NewsCardSkeleton key={index} />
      ))}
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
        publisher: { "@type": "Organization", name: "Bobo News" },
        mainEntityOfPage: hero.link,
      }
    : {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "Bobo News",
        url: "/",
      };

  return (
    <main className="min-h-screen bg-[#FAFAFA] text-[#111827]" id="main-content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="border-b border-[#111827] bg-[#FAFAFA]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-5 md:flex-row md:items-end md:justify-between md:px-6 lg:px-8">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.28em] text-[#D97706]">Google News France RSS</p>
            <h1 className="mt-2 font-serif text-5xl font-black leading-none text-[#111827] md:text-7xl">Bobo News</h1>
          </div>
          <div className="max-w-xl text-sm font-medium leading-6 text-[#4B5563]">
            Une une éditoriale générée depuis le flux français de Google News, enrichie par scoring, déduplication,
            catégorisation et extraction automatique des tendances.
          </div>
        </div>
      </header>

      {digest.fromCache ? (
        <div className="mx-auto max-w-[1440px] px-4 pt-4 md:px-6 lg:px-8" role="status">
          <p className="border border-[#D97706]/40 bg-[#FFFBEB] px-4 py-3 text-sm font-semibold text-[#92400E]">
            Le flux RSS est temporairement inaccessible. La dernière édition disponible est affichée.
          </p>
        </div>
      ) : null}

      <div className="mx-auto max-w-[1440px] space-y-10 px-4 py-8 md:px-6 lg:px-8">
        {hero ? (
          <>
            <Hero article={hero} />
            <BreakingNews articles={digest.breaking} />
            <TrendingTopics topics={digest.trendingTopics} />
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div className="space-y-12">
                <Suspense fallback={<GridFallback />}>
                  <NewsGrid articles={digest.articles.filter((article) => article.id !== hero.id)} />
                </Suspense>
                <LatestNews articles={digest.latest} />
                {digest.sections.map((section) => (
                  <CategorySection articles={section.articles} category={section.category} key={section.category} />
                ))}
                <Newsletter />
              </div>
              <Sidebar
                latest={digest.latest}
                mostRead={digest.articles}
                tags={digest.trendingTopics}
                topSources={digest.topSources}
                trends={digest.articles.filter((article) => article.score >= 90)}
              />
            </div>
          </>
        ) : (
          <section className="border border-[#E5E7EB] bg-white p-12 text-center">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-[#D97706]">Édition indisponible</p>
            <h2 className="mt-3 text-4xl font-black text-[#111827]">Aucune actualité à afficher</h2>
            <p className="mx-auto mt-4 max-w-xl text-[#6B7280]">
              Le flux RSS Google News France ne renvoie aucun article exploitable pour le moment.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
