import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ads/ad-slot";
import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { ArticleBody } from "@/components/article/article-body";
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

function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = { france: "France", international: "International", tech: "Tech", sport: "Sport", politique: "Politique", science: "Science", culture: "Culture" };
  return labels[category] ?? category;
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

  const related = await getRelatedArticles(article.id);
  const image = getArticleImage(imageFallbackArticle(article));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: articleJsonLd(article, image) }} />
      <ReadingProgress />
      <AnalyticsBeacon eventType="page_view" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} category={article.category} />
      <Container className="py-[var(--space-page-y)]">
        <article className="mx-auto max-w-4xl px-0">
          <div className="space-y-4 sm:space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryBadge category={article.category} />
              <EditorialBadge badge={article.badge} />
            </div>
            <h1 className="text-2xl font-bold leading-tight text-neutral-950 sm:text-3xl md:text-4xl lg:text-5xl">{article.title}</h1>
            <p className="text-base leading-7 text-neutral-700 sm:text-lg md:text-xl md:leading-8">{getArticleDisplayIntro(article)}</p>
            <div className="space-y-1">
              <ArticleMeta article={article} mode="article" />
              <ArticleSource article={article} />
            </div>
            <ShareArticleButton title={article.title} slug={article.slug} excerpt={article.excerpt} />
          </div>
          <AdSlot slot="article_top" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="my-6 sm:my-8" />
          <div className="relative overflow-hidden">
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
          <div className="mt-6 sm:mt-8">
            <ArticleBody article={article} />
          </div>
          <AdSlot slot="article_middle" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="my-8 sm:my-10" />
          <RelatedArticles articles={related} />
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
          sources: article.sources,
        }}
      />
    </>
  );
}
