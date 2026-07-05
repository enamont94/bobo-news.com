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
import { ImagePlaceholder } from "@/components/media/image-placeholder";
import { Container } from "@/components/ui/container";
import { getArticleDisplayIntro } from "@/lib/article-utils";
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

  return {
    title: `${article.title} - Bobo News`,
    description: article.seoDescription ?? article.excerpt,
    openGraph: {
      title: article.title,
      description: article.seoDescription ?? article.excerpt,
      type: "article",
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
    },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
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
            <ImagePlaceholder
              label={article.imageAlt ?? article.title}
              category={article.category}
              src={article.imageUrl}
              className="aspect-[16/9] min-h-0"
            />
          </div>
          {article.imageCredit ? (
            <p className="mt-2 text-xs leading-5 text-neutral-500">{article.imageCredit}</p>
          ) : null}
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
