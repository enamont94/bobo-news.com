import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ads/ad-slot";
import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { ArticleBody } from "@/components/article/article-body";
import { ArticleReadingRail } from "@/components/article/article-reading-rail";
import { ArticleMeta } from "@/components/article/article-meta";
import { ArticleSource } from "@/components/article/article-source";
import { CategoryBadge } from "@/components/article/category-badge";
import { EditorialBadge } from "@/components/article/editorial-badge";
import { RelatedArticles } from "@/components/article/related-articles";
import { ShareArticleButton } from "@/components/article/share-article-button";
import { ArticleAssistantPlaceholder } from "@/components/assistant/article-assistant-placeholder";
import { ArticleImage } from "@/components/media/article-image";
import { ReadingProgress } from "@/components/article/reading-progress";
import { Container } from "@/components/ui/container";
import { getCategoryLabel } from "@/config/categories";
import { getArticleImage } from "@/lib/article-image";
import { getArticleDisplayIntro } from "@/lib/article-utils";
import type { Article } from "@/lib/types";
import { getAllArticles, getArticleBySlug, getRelatedArticles } from "@/services/articles.service";

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getAllArticles()).map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    return {};
  }

  const image = getArticleImage(imageFallbackArticle(article));
  const categoryLabel = getCategoryLabel(article.category);
  const canonicalUrl = `https://bobo-news.com/articles/${article.slug}`;

  return {
    title: article.title,
    description: article.seoDescription ?? article.excerpt,
    alternates: {
      canonical: canonicalUrl,
    },
    keywords: [...(article.tags ?? []), categoryLabel].filter(Boolean).join(", "),
    openGraph: {
      title: article.title,
      description: article.seoDescription ?? article.excerpt,
      url: canonicalUrl,
      type: "article",
      locale: "fr_FR",
      siteName: "Bobo News",
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      images: [
        {
          url: image.src,
          alt: image.alt,
          width: 1200,
          height: 720,
        },
      ],
      tags: article.tags?.filter(Boolean) as string[] | undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.seoDescription ?? article.excerpt,
      images: [image.src],
    },
  };
}

function imageFallbackArticle(article: Article) {
  return { id: article.id, slug: article.slug, title: article.title, category: article.category, tags: article.tags, imageUrl: article.imageUrl, imageAlt: article.imageAlt, imageCredit: article.imageCredit, imageSource: article.imageSource, imageKind: article.imageKind };
}

function articleJsonLd(article: Article, image: { src: string; alt: string }): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.seoDescription ?? article.excerpt,
    image: image.src,
    datePublished: article.publishedAt,
    dateModified: article.updatedAt ?? article.publishedAt,
    author: { "@type": "Organization", name: "Bobo News", url: "https://bobo-news.com" },
    publisher: { "@type": "Organization", name: "Bobo News", url: "https://bobo-news.com" },
    mainEntityOfPage: { "@type": "WebPage", "@id": `https://bobo-news.com/articles/${article.slug}` },
    articleSection: getCategoryLabel(article.category),
    keywords: article.tags?.join(", "),
    inLanguage: "fr-FR",
  });
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const [related, allArticles] = await Promise.all([getRelatedArticles(article.id), getAllArticles()]);
  const latest = allArticles.filter((item) => item.id !== article.id).sort((a, b) => new Date(b.publishedAt ?? 0).getTime() - new Date(a.publishedAt ?? 0).getTime()).slice(0, 3);
  const trending = allArticles.filter((item) => item.id !== article.id).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 3);
  const image = getArticleImage(imageFallbackArticle(article));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleJsonLd(article, image) }} />
      <ReadingProgress />
      <AnalyticsBeacon eventType="page_view" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} category={article.category} />
      <Container className="article-page-shell py-[var(--space-page-y)]">
        <article className="mx-auto max-w-[1280px] px-0">
          <header className="article-hero space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryBadge category={article.category} />
              <EditorialBadge badge={article.badge} />
            </div>
            <h1 className="max-w-5xl text-[clamp(2.5rem,6vw,4.5rem)] font-bold leading-[0.98] tracking-[-0.035em] text-neutral-950">{article.title}</h1>
            <p className="max-w-3xl text-lg leading-8 text-neutral-700 sm:text-xl sm:leading-9">{getArticleDisplayIntro(article)}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-neutral-200 py-4">
              <ArticleMeta article={article} mode="article" />
              <span className="text-xs font-medium text-neutral-600">Par la rédaction de Bobo News</span>
              <ArticleSource article={article} />
            </div>
            <ShareArticleButton title={article.title} slug={article.slug} excerpt={article.excerpt} />
          </header>
          <AdSlot slot="article_top" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="my-6 sm:my-8" />
          <div className="article-cover relative overflow-hidden">
            <ArticleImage
              src={article.imageUrl}
              alt={article.imageAlt ?? article.title}
              category={article.category}
              imageKind={article.imageKind}
              imageCredit={article.imageCredit}
              imageSource={article.imageSource}
              ratio="hero"
              priority
              showCredit
              id={article.id}
              slug={article.slug}
              title={article.title}
              tags={article.tags}
              className="aspect-[16/9] min-h-0"
            />
          </div>
          <div className="article-layout mt-10 sm:mt-14">
            <ArticleReadingRail title={article.title} slug={article.slug} excerpt={article.excerpt} readingTime={article.readingTime} sections={["Contexte", "Les faits", "Perspective", "À retenir"]} latestArticles={latest} trendingArticles={trending} />
            <div className="article-column"><ArticleBody article={article} /></div>
          </div>
          <div className="article-mobile-share lg:hidden"><ShareArticleButton title={article.title} slug={article.slug} excerpt={article.excerpt} /></div>
          <AdSlot slot="article_middle" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="my-8 sm:my-10" />
          <RelatedArticles articles={related} />
          <section id="newsletter" className="article-newsletter mt-12 sm:mt-16" aria-labelledby="newsletter-title">
            <div><p className="article-rail__label">La newsletter Bobo News</p><h2 id="newsletter-title" className="text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl">Comprendre l’essentiel, avant le bruit.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-neutral-600">Une sélection des faits, analyses et histoires qui méritent votre temps.</p></div>
            <form className="flex w-full flex-col gap-2 sm:max-w-md sm:flex-row" action="/#newsletter" method="post"><label className="sr-only" htmlFor="article-newsletter-email">Votre adresse e-mail</label><input id="article-newsletter-email" name="email" type="email" required placeholder="vous@exemple.fr" className="min-h-12 min-w-0 flex-1 border border-neutral-300 bg-white px-4 text-sm text-neutral-950 outline-none transition focus:border-neutral-950" /><button type="submit" className="touch-target min-h-12 bg-neutral-950 px-5 text-sm font-semibold text-white transition-colors hover:bg-neutral-700">S’inscrire</button></form>
          </section>
          <AdSlot slot="article_bottom" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="mt-8 sm:mt-10" />
        </article>
      </Container>
      <ArticleAssistantPlaceholder
        article={{
          title: article.title,
          slug: article.slug,
          excerpt: article.excerpt,
          content: article.content,
          category: article.category,
        }}
      />
    </>
  );
}
