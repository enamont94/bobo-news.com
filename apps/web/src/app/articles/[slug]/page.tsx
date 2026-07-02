import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ads/ad-slot";
import { ArticleBody } from "@/components/article/article-body";
import { ArticleMeta } from "@/components/article/article-meta";
import { CategoryBadge } from "@/components/article/category-badge";
import { RelatedArticles } from "@/components/article/related-articles";
import { ArticleAssistantPlaceholder } from "@/components/assistant/article-assistant-placeholder";
import { ImagePlaceholder } from "@/components/media/image-placeholder";
import { Container } from "@/components/ui/container";
import { articles } from "@/data/mock-articles";
import { getArticleBySlug, getRelatedArticles } from "@/lib/product-rules";

export function generateStaticParams() {
  return articles.map((article) => ({ slug: article.slug }));
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  const related = getRelatedArticles(article);

  return (
    <>
      <Container className="py-[var(--space-page-y)]">
        <article className="mx-auto max-w-4xl">
          <div className="space-y-5">
            <CategoryBadge category={article.category} />
            <h1 className="text-3xl font-bold leading-tight text-neutral-950 md:text-5xl">{article.title}</h1>
            <p className="text-lg leading-8 text-neutral-700 md:text-xl">{article.excerpt}</p>
            <ArticleMeta article={article} />
          </div>
          <AdSlot slot="article_top" className="my-8" />
          <ImagePlaceholder label={article.imageAlt} className="aspect-[16/9] min-h-0" />
          <p className="mt-3 text-xs text-neutral-500">Source : {article.sourceName}</p>
          <div className="mt-8">
            <ArticleBody article={article} />
          </div>
          <AdSlot slot="article_middle" className="my-10" />
          <RelatedArticles articles={related} />
        </article>
      </Container>
      <ArticleAssistantPlaceholder />
    </>
  );
}
