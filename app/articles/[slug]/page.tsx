import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  Sparkles,
  Users,
} from "lucide-react";
import { BottomNavigation, EditorialFooter, MediaNavbar } from "@/components/news-home";
import { NewsCard } from "@/components/NewsCard";
import { getArticleBySlug, getGoogleNewsDigest } from "@/lib/googleNews";
import { getOrGenerateArticleImage } from "@/lib/articleImageCache";
import { getOrRewriteArticleContent } from "@/lib/articleContentCache";
import { getCategoryDefinition } from "@/lib/editorial-taxonomy";
import { buildEditorialBrief } from "@/lib/editorial-validation";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

const FORMAT_LABELS = {
  flash: "Flash",
  brief: "Breve",
  article: "Article",
  analysis: "Analyse",
  live: "Live",
} as const;

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Aujourd'hui";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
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
  const [article, digest] = await Promise.all([getArticleBySlug(slug), getGoogleNewsDigest()]);

  if (!article) notFound();

  const [heroImage, editorialContent] = await Promise.all([
    getOrGenerateArticleImage(slug, article.title, article.category, article.image),
    getOrRewriteArticleContent(slug, article.title, article.description),
  ]);

  const category = getCategoryDefinition(article.category);
  const brief = buildEditorialBrief(article);
  const accentColor = category.color;

  const articleText = [
    editorialContent.chapo,
    ...editorialContent.sections.flatMap((section) => section.paragraphs),
    ...(editorialContent.liveUpdates ?? []).map((update) => `${update.title} ${update.body}`),
  ].join(" ");
  const mins = readingTime(articleText);

  const related = digest.articles
    .filter((item) => item.slug !== article.slug && item.category === article.category)
    .slice(0, 4);
  const relatedArticles = related.length >= 2
    ? related
    : digest.articles.filter((item) => item.slug !== article.slug).slice(0, 4);

  const schema = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.description,
    image: heroImage,
    datePublished: article.publishedAt,
    dateModified: article.publishedAt,
    author: { "@type": "Organization", name: article.author ?? "Bobo News" },
    publisher: { "@type": "Organization", name: "Bobo News", logo: { "@type": "ImageObject", url: "/favicon-96x96.png" } },
    mainEntityOfPage: `/articles/${article.slug}`,
    isAccessibleForFree: true,
    articleSection: category.label,
    keywords: [category.label, brief.topic, ...article.words.slice(0, 8)].join(", "),
  };

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: "/" },
      { "@type": "ListItem", position: 2, name: category.label, item: `/categories/${category.slug}` },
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
        <section className="relative overflow-hidden" style={{ minHeight: "min(72vh, 580px)", background: category.gradient }}>
          <div className="absolute inset-0">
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
          <div className="absolute inset-0" style={{ background: category.overlay }} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/78 via-black/32 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 h-[3px]" style={{ background: accentColor }} />

          <div className="relative flex h-full min-h-[inherit] flex-col justify-end px-4 pb-10 pt-20 md:px-8 lg:px-16">
            <div className="mx-auto w-full max-w-[900px]">
              <span
                className="mb-4 inline-flex items-center rounded-full px-3 py-1 text-[11px] font-[800] uppercase tracking-[0.2em] text-white"
                style={{ backgroundColor: accentColor }}
              >
                {FORMAT_LABELS[editorialContent.format]} - {category.label}
              </span>
              <h1 className="font-serif text-[clamp(28px,5vw,58px)] font-[800] leading-[1.05] tracking-[-0.01em] text-white">
                {article.title}
              </h1>
              <div className="mt-5 flex flex-wrap items-center gap-4 text-[12px] font-[500] text-white/65">
                <span className="flex items-center gap-1.5">
                  <Calendar size={12} />
                  {formatDate(article.publishedAt)}
                </span>
                <span className="text-white/30">-</span>
                <span className="flex items-center gap-1.5">
                  <Clock size={12} />
                  {mins} min de lecture
                </span>
                <span className="text-white/30">-</span>
                <span>{brief.importance}</span>
              </div>
            </div>
          </div>
        </section>

        <div className="border-b border-[#E5E7EB] bg-[#F8FAFC]">
          <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 py-3 md:px-8">
            <Link href="/" className="flex items-center gap-1.5 text-[12px] font-[600] text-[#94A3B8] transition hover:text-[#0F172A]">
              <ArrowLeft size={13} />
              Accueil
            </Link>
            <span className="text-[#E5E7EB]">/</span>
            <Link href={`/categories/${category.slug}`} className="text-[12px] font-[600] text-[#94A3B8] transition hover:text-[#0F172A]">
              {category.label}
            </Link>
            <span className="text-[#E5E7EB]">/</span>
            <span className="line-clamp-1 text-[12px] font-[600] text-[#0F172A]">{article.title}</span>
          </div>
        </div>

        <div className="mx-auto max-w-[1200px] px-4 py-10 pb-32 md:px-8 lg:pb-16">
          <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_310px]">
            <article>
              <p className="mb-8 text-[clamp(18px,2vw,22px)] font-[500] leading-[1.7] text-[#334155]">
                {editorialContent.chapo}
              </p>

              <figure className="mb-10 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC]">
                <Image
                  src={heroImage}
                  alt={article.title}
                  width={1200}
                  height={675}
                  className="aspect-[16/9] w-full object-cover"
                  sizes="(max-width: 1024px) 100vw, 860px"
                  unoptimized={heroImage.startsWith("data:") || heroImage.includes("openrouter")}
                />
              </figure>

              <section className="mb-12 grid gap-4 md:grid-cols-[1.15fr_.85fr]">
                <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-6">
                  <div className="mb-4 flex items-center gap-2">
                    <Sparkles size={17} style={{ color: accentColor }} />
                    <h2 className="text-[18px] font-[900] text-[#0F172A]">Resume IA</h2>
                  </div>
                  <ul className="space-y-3">
                    {brief.keyPoints.map((point) => (
                      <li key={point} className="flex gap-3 text-[14px] leading-7 text-[#475569]">
                        <CheckCircle2 size={16} className="mt-1 shrink-0" style={{ color: accentColor }} />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                  <p className="text-[10px] font-[800] uppercase tracking-[0.2em] text-[#94A3B8]">Importance</p>
                  <p className="mt-2 text-[26px] font-[900] text-[#0F172A]">{brief.importance}</p>
                  <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#F1F5F9]">
                    <div className="h-full rounded-full" style={{ width: `${brief.validation.score}%`, background: accentColor }} />
                  </div>
                  <p className="mt-3 text-[12px] font-[700] text-[#64748B]">
                    Coherence editoriale : {brief.validation.score}/100
                  </p>
                </div>
              </section>

              {editorialContent.format === "live" && editorialContent.liveUpdates && (
                <section className="mb-12 rounded-2xl border border-[#E5E7EB] bg-[#0B1220] p-5 text-white md:p-6" aria-labelledby="live-heading">
                  <div className="mb-6 flex items-center gap-3">
                    <span className="flex h-3 w-3 rounded-full bg-red-500 shadow-[0_0_0_6px_rgba(239,68,68,.18)]" />
                    <h2 id="live-heading" className="text-[18px] font-[900] uppercase tracking-[0.16em]">Direct</h2>
                  </div>
                  <ol className="space-y-5">
                    {editorialContent.liveUpdates.map((update, index) => (
                      <li key={`${update.time}-${index}`} className="grid gap-3 border-t border-white/10 pt-5 first:border-0 first:pt-0 md:grid-cols-[76px_1fr]">
                        <time className="text-[13px] font-[900] tabular-nums text-[#93C5FD]">{update.time}</time>
                        <div>
                          <h3 className="text-[17px] font-[800] leading-snug text-white">{update.title}</h3>
                          <p className="mt-1.5 text-[15px] leading-7 text-white/70">{update.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              <div className="space-y-10">
                {editorialContent.sections.map((section) => (
                  <section key={section.heading} className="space-y-5">
                    <h2 className="font-serif text-[clamp(24px,3vw,34px)] font-[800] leading-tight text-[#0F172A]">
                      {section.heading}
                    </h2>
                    {section.paragraphs.map((paragraph, index) => (
                      <p key={index} className="text-[clamp(16px,1.3vw,18px)] font-[400] leading-[1.9] text-[#374151]">
                        {paragraph}
                      </p>
                    ))}
                  </section>
                ))}
              </div>

              <section className="mt-12 grid gap-5 md:grid-cols-2">
                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                  <div className="mb-5 flex items-center gap-2">
                    <Clock size={17} style={{ color: accentColor }} />
                    <h2 className="text-[18px] font-[900] text-[#0F172A]">Chronologie</h2>
                  </div>
                  <ol className="space-y-4">
                    {brief.timeline.map((item) => (
                      <li key={item.label} className="border-l-2 pl-4" style={{ borderColor: accentColor }}>
                        <p className="text-[12px] font-[900] uppercase tracking-[0.14em]" style={{ color: accentColor }}>{item.label}</p>
                        <p className="mt-1 text-[14px] leading-6 text-[#475569]">{item.text}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                  <div className="mb-5 flex items-center gap-2">
                    <Users size={17} style={{ color: accentColor }} />
                    <h2 className="text-[18px] font-[900] text-[#0F172A]">Qui est concerne</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {brief.audience.map((item) => (
                      <span key={item} className="rounded-lg px-3 py-1.5 text-[12px] font-[800]" style={{ background: category.softColor, color: accentColor }}>
                        {item}
                      </span>
                    ))}
                  </div>
                  {brief.glossary.length > 0 && (
                    <div className="mt-6 space-y-3">
                      <h3 className="text-[13px] font-[900] uppercase tracking-[0.14em] text-[#94A3B8]">Glossaire</h3>
                      {brief.glossary.map((item) => (
                        <p key={item.term} className="text-[13px] leading-6 text-[#64748B]">
                          <strong className="text-[#0F172A]">{item.term}</strong> - {item.definition}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {editorialContent.faq && editorialContent.faq.length > 0 && (
                <section className="mt-12 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                  <h2 className="mb-5 text-[20px] font-[800] text-[#0F172A]">Questions utiles</h2>
                  <div className="space-y-5">
                    {editorialContent.faq.map((item) => (
                      <div key={item.question}>
                        <h3 className="text-[15px] font-[800] text-[#0F172A]">{item.question}</h3>
                        <p className="mt-1.5 text-[14px] leading-7 text-[#64748B]">{item.answer}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <div className="mt-12 flex flex-col items-start gap-4 rounded-2xl border border-[#E5E7EB] bg-[#F8FAFC] p-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[14px] leading-[1.6] text-[#64748B]">{editorialContent.sourceNote}</p>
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

            <aside className="space-y-6 lg:sticky lg:top-[100px] lg:self-start">
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-1.5 text-[10px] font-[800] uppercase tracking-[0.2em] text-[#94A3B8]">Publie le</p>
                <p className="text-[14px] font-[700] text-[#0F172A]">{formatDate(article.publishedAt)}</p>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-3 text-[10px] font-[800] uppercase tracking-[0.2em] text-[#94A3B8]">Rubrique</p>
                <Link href={`/categories/${category.slug}`} className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-[700] text-white transition hover:opacity-90" style={{ backgroundColor: accentColor }}>
                  {category.label}
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-1.5 text-[10px] font-[800] uppercase tracking-[0.2em] text-[#94A3B8]">Temps de lecture</p>
                <p className="flex items-center gap-2 text-[14px] font-[700] text-[#0F172A]">
                  <Clock size={14} className="text-[#94A3B8]" />
                  {mins} min
                </p>
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-3 text-[10px] font-[800] uppercase tracking-[0.2em] text-[#94A3B8]">Validation</p>
                <div className="flex items-center gap-2">
                  {brief.validation.status === "blocked" ? (
                    <AlertTriangle size={16} className="text-red-500" />
                  ) : (
                    <FileCheck2 size={16} style={{ color: accentColor }} />
                  )}
                  <p className="text-[14px] font-[800] text-[#0F172A]">{brief.validation.score}/100</p>
                </div>
                {brief.validation.issues.length > 0 && (
                  <p className="mt-2 text-[12px] leading-5 text-[#64748B]">{brief.validation.issues[0]}</p>
                )}
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_2px_8px_rgba(15,23,42,.04)]">
                <p className="mb-3 text-[10px] font-[800] uppercase tracking-[0.2em] text-[#94A3B8]">Metadonnees</p>
                <div className="space-y-3 text-[13px] text-[#64748B]">
                  <p><strong className="text-[#0F172A]">Source :</strong> {article.source}</p>
                  <p><strong className="text-[#0F172A]">Sujet :</strong> {brief.topic}</p>
                  <p><strong className="text-[#0F172A]">Popularite :</strong> {article.score}</p>
                  <p><strong className="text-[#0F172A]">Statut :</strong> {brief.validation.status}</p>
                </div>
              </div>
            </aside>
          </div>

          {relatedArticles.length > 0 && (
            <section className="mt-20 border-t border-[#E5E7EB] pt-14">
              <div className="mb-10 flex items-end justify-between">
                <div>
                  <p className="text-[10px] font-[800] uppercase tracking-[0.28em]" style={{ color: accentColor }}>Continuer la lecture</p>
                  <h2 className="mt-1.5 font-serif text-[clamp(24px,3vw,34px)] font-[400] text-[#0F172A]">Articles similaires</h2>
                </div>
                <Link href={`/categories/${category.slug}`} className="hidden items-center gap-1.5 text-[13px] font-[700] text-[#2563EB] transition hover:text-[#1D4ED8] sm:flex">
                  Voir tout <ArrowRight size={14} />
                </Link>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {relatedArticles.map((item) => (
                  <NewsCard key={item.id} article={item} />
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
