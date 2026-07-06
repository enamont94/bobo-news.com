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
import { ArticleAssistantPlaceholder } from "@/components/assistant/article-assistant-placeholder";
import { ArticleImage } from "@/components/media/article-image";
import { Container } from "@/components/ui/container";
import { getArticleImage } from "@/lib/article-image";
import { getArticleDisplayIntro } from "@/lib/article-utils";
import { getAllArticles, getAnyArticleBySlug, getArticleBySlug, getRelatedArticles } from "@/services/articles.service";

export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getAllArticles()).map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    const inProgress = await getAnyArticleBySlug(slug);
    if (inProgress) {
      return {
        title: `${inProgress.title} (en cours d'enrichissement) - Bobo News`,
        description: inProgress.excerpt || "Article en cours de rédaction",
        robots: { index: false },
      };
    }
    return {};
  }

  const image = getArticleImage(article);

  return {
    title: `${article.title} - Bobo News`,
    description: article.seoDescription ?? article.excerpt,
    openGraph: {
      title: article.title,
      description: article.seoDescription ?? article.excerpt,
      type: "article",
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
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.seoDescription ?? article.excerpt,
      images: [image.src],
    },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    const inProgressArticle = await getAnyArticleBySlug(slug);

    if (!inProgressArticle) {
      notFound();
    }

    return (
      <Container className="py-[var(--space-page-y)]">
        <AnalyticsBeacon eventType="page_view" pagePath={`/articles/${slug}`} />
        <article className="mx-auto max-w-4xl px-0">
          <div className="space-y-4 text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-700">
              En cours d&apos;enrichissement
            </div>
            <h1 className="text-2xl font-bold leading-tight text-neutral-950 sm:text-3xl md:text-4xl">
              {inProgressArticle.title}
            </h1>
            {inProgressArticle.excerpt && (
              <p className="mx-auto max-w-2xl text-base leading-7 text-neutral-600 sm:text-lg">
                {inProgressArticle.excerpt}
              </p>
            )}
            <p className="mt-6 text-neutral-500">
              Cet article est en cours de rédaction. Revenez bient&ocirc;t pour
              découvrir sa version complète.
            </p>
          </div>
        </article>
      </Container>
    );
  }

  const related = await getRelatedArticles(article.id);

  return (
    <>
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
