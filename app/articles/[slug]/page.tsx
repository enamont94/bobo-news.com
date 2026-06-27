import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Calendar, Clock, ExternalLink } from "lucide-react";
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

const CATEGORY_GRADIENTS: Record<string, string> = {
  France:        "linear-gradient(135deg,#1e3a8a 0%,#2563eb 100%)",
  International: "linear-gradient(135deg,#0f172a 0%,#334155 100%)",
  Tech:          "linear-gradient(135deg,#4c1d95 0%,#7c3aed 100%)",
  Sport:         "linear-gradient(135deg,#064e3b 0%,#059669 100%)",
  Politique:     "linear-gradient(135deg,#7f1d1d 0%,#dc2626 100%)",
  Science:       "linear-gradient(135deg,#0c4a6e 0%,#0891b2 100%)",
  Culture:       "linear-gradient(135deg,#831843 0%,#be185d 100%)",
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
    getOrGenerateArticleImage(slug, article.title, article.category, article.image),
    getOrRewriteArticleContent(slug, article.title, article.description),
  ]);

  const accentColor = CATEGORY_COLORS[article.category] ?? "#2563EB";
  const gradient = CATEGORY_GRADIENTS[article.category] ?? CATEGORY_GRADIENTS.France;
  const related = digest.articles
    .filter((a) => a.slug !== slug && a.category === article.category)
    .slice(0, 4);
  const relatedArticles = related.length >= 2 ? related : digest.articles.filter((a) => a.slug !== slug).slice(0, 4);

  const mins = readingTime(bodyParagraphs.join(" "));

  const schema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.description,
    image: heroImage,
    datePublished: article.publishedAt,
    dateModified: article.publishedAt,
    author: { "@type": "Organization", name: "Bobo News" },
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
      <div className="ed-reading-progress" aria-hidden="true" />
      <MediaNavbar />

      <main id="main-content" className="min-h-screen bg-white">

        {/* ── Hero full-bleed ── */}
        <div className="relative overflow-hidden" style={{ minHeight: "min(72vh, 580px)" }}>
          {/* Background image */}
          <div className="absolute inset-0" style={{ background: gradient }}>
            <Image
              src={heroImage}
              alt={article.title}
              fill
              priority
              className="object-cover opacity-60 mix-blend-overlay"
              sizes="100vw"
              unoptimized={heroImage.startsWith("data:") || heroImage.includes("openrouter")}
            />
          </div>
          {/* Gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/30 via-transparent to-transparent" />
          {/* Accent line */}
          <div className="absolute bottom-0 left-0 right-0 h-[3px]" style={{ background: accentColor }} />

          {/* Content */}
          <div className="relative flex h-full min-h-[inherit] flex-col justify-end px-4 pb-10 pt-20 md:px-8 lg:px-16">
            <div className="mx-auto w-full max-w-[860px]">
              {/* Category */}
              <span
                className="mb-4 inline-flex items-center rounded-full px-3 py-1 text-[11px] font-[800] uppercase tracking-[0.2em] text-white"
                style={{ backgroundColor: accentColor }}
              >
                {article.category}
              </span>

              {/* Title */}
              <h1 className="font-serif text-[clamp(28px,5vw,58px)] font-[400] leading-[1.05] tracking-[-0.01em] text-white">
                {article.title}
              </h1>

              {/* Meta */}
              <div className="mt-5 flex flex-wrap items-center gap-4 text-[12px] font-[500] text-white/60">
                <span className="flex items-center gap-1.5">
                  <Calendar size={12} />
                  {formatDate(article.publishedAt)}
                </span>
                <span className="text-white/30">·</span>
                <span className="flex items-center gap-1.5">
                  <Clock size={12} />
                  {mins} min de lecture
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Breadcrumb ── */}
        <div className="border-b border-[#E5E7EB] bg-[#F8FAFC]">
          <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 py-3 md:px-8">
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

        {/* ── Content ── */}
        <div className="mx-auto max-w-[1200px] px-4 py-10 pb-32 md:px-8 lg:pb-16">
          <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_300px]">

            {/* Article body */}
            <article>
              {/* Chapô */}
              <p className="mb-10 text-[clamp(18px,2vw,22px)] font-[400] leading-[1.7] text-[#334155]">
                {article.description}
              </p>

              {/* Body */}
              <div className="space-y-6">
                {bodyParagraphs.map((para, i) => (
                  <p
                    key={i}
                    className={
                      i === 0
                        ? "text-[clamp(17px,1.5vw,19px)] font-[500] leading-[1.85] text-[#1E293B]"
                        : "text-[clamp(16px,1.3vw,18px)] font-[400] leading-[1.9] text-[#374151]"
                    }
                  >
                    {para}
                  </p>
                ))}
              </div>

              {/* CTA — lire la source */}
              <div className="mt-12 flex flex-col items-start gap-4 rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[14px] leading-[1.6] text-[#64748B]">
                  Pour accéder à l'article original et aux sources complètes, cliquez ci-dessous.
                </p>
                <a
                  href={article.link}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0F172A] px-5 py-3 text-[13px] font-[700] text-white transition hover:bg-[#2563EB]"
                >
                  Article original
                  <ExternalLink size={13} />
                </a>
              </div>
            </article>

            {/* Sidebar */}
            <aside className="space-y-6 lg:sticky lg:top-[100px] lg:self-start">
              {/* Date */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-1.5 text-[10px] font-[800] uppercase tracking-[0.2em] text-[#94A3B8]">Publié le</p>
                <p className="text-[14px] font-[700] text-[#0F172A]">{formatDate(article.publishedAt)}</p>
              </div>

              {/* Category */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-3 text-[10px] font-[800] uppercase tracking-[0.2em] text-[#94A3B8]">Rubrique</p>
                <Link
                  href={`/categories/${article.category.toLowerCase()}`}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-[700] text-white transition hover:opacity-90"
                  style={{ backgroundColor: accentColor }}
                >
                  {article.category}
                  <ArrowRight size={13} />
                </Link>
              </div>

              {/* Reading time */}
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-1.5 text-[10px] font-[800] uppercase tracking-[0.2em] text-[#94A3B8]">Temps de lecture</p>
                <p className="flex items-center gap-2 text-[14px] font-[700] text-[#0F172A]">
                  <Clock size={14} className="text-[#94A3B8]" />
                  {mins} min
                </p>
              </div>
            </aside>
          </div>

          {/* ── Related articles ── */}
          {relatedArticles.length > 0 && (
            <section className="mt-20 border-t border-[#E5E7EB] pt-14">
              <div className="mb-10 flex items-end justify-between">
                <div>
                  <p className="text-[10px] font-[800] uppercase tracking-[0.28em] text-[#2563EB]">Continuer la lecture</p>
                  <h2 className="mt-1.5 font-serif text-[clamp(24px,3vw,34px)] font-[400] text-[#0F172A]">Articles similaires</h2>
                </div>
                <Link
                  href={`/categories/${article.category.toLowerCase()}`}
                  className="hidden items-center gap-1.5 text-[13px] font-[700] text-[#2563EB] transition hover:text-[#1D4ED8] sm:flex"
                >
                  Voir tout <ArrowRight size={14} />
                </Link>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
