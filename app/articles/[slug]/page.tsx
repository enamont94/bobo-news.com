import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Calendar, Clock, ExternalLink } from "lucide-react";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";
import { NewsCard } from "@/components/NewsCard";
import { getArticleBySlug, getGoogleNewsDigest } from "@/lib/googleNews";
import { getOrGenerateArticleImage } from "@/lib/articleImageCache";
import { getOrRewriteArticleContent } from "@/lib/articleContentCache";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

const CATEGORY_COLORS: Record<string, string> = {
  France:        "#2563EB",
  International: "#0F172A",
  Tech:          "#7C3AED",
  Sport:         "#059669",
  Politique:     "#DC2626",
  Science:       "#0891B2",
  Culture:       "#BE185D",
};

function formatDate(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Aujourd'hui";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
}

function readingTime(text: string) {
  return Math.max(1, Math.ceil(text.trim().split(/\s+/).length / 200));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return { title: "Article introuvable" };

  const image = await getOrGenerateArticleImage(slug, article.title, article.category, article.image);

  return {
    title: article.title,
    description: article.description,
    alternates: { canonical: `/articles/${article.slug}` },
    openGraph: {
      title: article.title,
      description: article.description,
      images: [{ url: image, width: 1200, height: 630, alt: article.title }],
      type: "article",
      publishedTime: article.publishedAt,
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.description,
      images: [image],
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const [article, digest] = await Promise.all([
    getArticleBySlug(slug),
    getGoogleNewsDigest(),
  ]);



  if (!article) notFound();

  const [heroImage, bodyParagraphs] = await Promise.all([
    getOrGenerateArticleImage(
      slug,
      article.title,
      article.category,
      article.image
    ),
    getOrRewriteArticleContent(slug, article.title, article.description),
  ]);

  const accentColor = CATEGORY_COLORS[article.category] ?? "#2563EB";
  const related = digest.articles
    .filter((a) => a.slug !== slug && a.category === article.category)
    .slice(0, 3);
  const relatedArticles = related.length >= 2 ? related : digest.articles.filter((a) => a.slug !== slug).slice(0, 3);

  const mins = readingTime(article.description);

  const schema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.description,
    image: heroImage,
    datePublished: article.publishedAt,
    dateModified: article.publishedAt,
    author: { "@type": "Organization", name: article.source },
    publisher: { "@type": "Organization", name: "Bobo News", logo: { "@type": "ImageObject", url: "/favicon-96x96.png" } },
    mainEntityOfPage: `/articles/${article.slug}`,
    isAccessibleForFree: true,
  };

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: "/" },
      { "@type": "ListItem", position: 2, name: article.category, item: `/categories/${article.category.toLowerCase()}` },
      { "@type": "ListItem", position: 3, name: article.title, item: `/articles/${article.slug}` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      {/* Reading progress bar — native CSS scroll-driven animation */}
      <div className="ed-reading-progress" aria-hidden="true" />
      <MediaNavbar />

      <main id="main-content" className="min-h-screen bg-white">
        {/* Breadcrumb */}
        <div className="border-b border-[#E5E7EB] bg-[#F8FAFC]">
          <div className="mx-auto flex max-w-[1400px] items-center gap-2 px-4 py-3 md:px-8">
            <Link href="/" className="flex items-center gap-1.5 text-[12px] font-[600] text-[#94A3B8] transition hover:text-[#0F172A]">
              <ArrowLeft size={13} />
              Accueil
            </Link>
            <span className="text-[#E5E7EB]">/</span>
            <Link
              href={`/categories/${article.category.toLowerCase()}`}
              className="text-[12px] font-[600] text-[#94A3B8] transition hover:text-[#0F172A]"
            >
              {article.category}
            </Link>
            <span className="text-[#E5E7EB]">/</span>
            <span className="line-clamp-1 text-[12px] font-[600] text-[#0F172A]">{article.title}</span>
          </div>
        </div>

        <div className="mx-auto max-w-[1400px] px-4 py-10 pb-32 md:px-8 lg:pb-16">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_340px]">

            {/* Article */}
            <article>
              {/* Header */}
              <header className="mb-8 space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className="rounded-lg px-2.5 py-1 text-[11px] font-[800] uppercase tracking-[0.18em] text-white"
                    style={{ backgroundColor: accentColor }}
                  >
                    {article.category}
                  </span>
                </div>

                <h1 className="font-serif text-[clamp(28px,4.5vw,52px)] font-[400] leading-[1.06] tracking-[-0.01em] text-[#0F172A]">
                  {article.title}
                </h1>

                <p className="text-[18px] leading-8 text-[#475569]">{article.description}</p>

                {/* Meta */}
                <div className="flex flex-wrap items-center gap-4 border-y border-[#E5E7EB] py-4">
                  <div className="flex items-center gap-1.5 text-[13px] font-[600] text-[#475569]">
                    <Calendar size={14} className="text-[#94A3B8]" />
                    {formatDate(article.publishedAt)}
                  </div>
                  <div className="flex items-center gap-1.5 text-[13px] font-[600] text-[#475569]">
                    <Clock size={14} className="text-[#94A3B8]" />
                    {mins} min de lecture
                  </div>
                </div>
              </header>

              {/* Hero image — AI generated or publisher original */}
              <div className="relative mb-10 aspect-[16/9] overflow-hidden rounded-[18px] bg-[#F1F5F9]">
                <Image
                  src={heroImage}
                  alt={article.title}
                  fill
                  priority
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, (max-width: 1400px) 65vw, 900px"
                  unoptimized={heroImage.startsWith("data:") || heroImage.includes("openrouter")}
                />
                {/* Category accent bar */}
                <div
                  className="absolute bottom-0 left-0 right-0 h-[3px]"
                  style={{ background: accentColor }}
                />
              </div>

              {/* Body — AI-rewritten editorial content */}
              <div className="space-y-7">
                {bodyParagraphs.map((para, i) => (
                  <p
                    key={i}
                    className={i === 0
                      ? "text-[20px] font-[500] leading-[1.8] text-[#1E293B]"
                      : "text-[17px] font-[400] leading-[1.85] text-[#374151]"}
                  >
                    {para}
                  </p>
                ))}
              </div>

              {/* CTA — lire la suite */}
              <div className="mt-10 rounded-[22px] border border-[#E5E7EB] bg-[#F8FAFC] p-7">
                <p className="mb-4 text-[15px] leading-7 text-[#475569]">
                  Pour lire l'intégralité de cet article et accéder à toutes les sources, cliquez sur le lien ci-dessous.
                </p>
                <a
                  href={article.link}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F172A] px-6 py-3 text-[13px] font-[700] text-white transition hover:bg-[#2563EB]"
                >
                  Lire la suite
                  <ExternalLink size={14} />
                </a>
              </div>
            </article>

            {/* Sidebar */}
            <aside className="space-y-8 lg:sticky lg:top-[84px] lg:self-start">
              {/* Source card */}
              <div className="rounded-[18px] border border-[#E5E7EB] bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-3 text-[11px] font-[800] uppercase tracking-[0.18em] text-[#94A3B8]">Publié le</p>
                <p className="text-[14px] font-[600] text-[#0F172A]">{formatDate(article.publishedAt)}</p>
                <a
                  href={article.link}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-4 flex items-center gap-1.5 text-[12px] font-[700] text-[#2563EB] transition hover:text-[#1D4ED8]"
                >
                  Lire la suite <ArrowUpRight size={13} />
                </a>
              </div>

              {/* Category link */}
              <div className="rounded-[18px] border border-[#E5E7EB] bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-3 text-[11px] font-[800] uppercase tracking-[0.18em] text-[#94A3B8]">Rubrique</p>
                <Link
                  href={`/categories/${article.category.toLowerCase()}`}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-[700] text-white transition hover:opacity-90"
                  style={{ backgroundColor: accentColor }}
                >
                  {article.category}
                  <ArrowUpRight size={13} />
                </Link>
              </div>
            </aside>
          </div>

          {/* Related articles */}
          {relatedArticles.length > 0 && (
            <section className="mt-16 border-t border-[#E5E7EB] pt-12">
              <div className="mb-8 flex items-end justify-between">
                <div>
                  <p className="text-[11px] font-[800] uppercase tracking-[0.24em] text-[#2563EB]">Continuer la lecture</p>
                  <h2 className="mt-1 text-[26px] font-[800] text-[#0F172A]">Articles similaires</h2>
                </div>
                <Link
                  href={`/categories/${article.category.toLowerCase()}`}
                  className="hidden text-[13px] font-[700] text-[#2563EB] transition hover:text-[#1D4ED8] sm:block"
                >
                  Voir tout →
                </Link>
              </div>
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {relatedArticles.map((a) => (
                  <NewsCard key={a.id} article={a} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <EditorialFooter />
      <BottomNavigation />
    </>
  );
}
