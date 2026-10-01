import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ads/ad-slot";
import { AnalyticsBeacon } from "@/components/analytics/analytics-beacon";
import { ArticleBody } from "@/components/article/article-body";
import { ArticleReadingRail } from "@/components/article/article-reading-rail";
import { ArticleSource } from "@/components/article/article-source";
import { ArticleKeyFacts } from "@/components/article/article-key-facts";
import { CategoryBadge } from "@/components/article/category-badge";
import { EditorialBadge } from "@/components/article/editorial-badge";
import { RelatedArticles } from "@/components/article/related-articles";
import { ShareArticleButton } from "@/components/article/share-article-button";
import { ArticleAssistantPlaceholder } from "@/components/assistant/article-assistant-placeholder";
import { ArticleImage } from "@/components/media/article-image";
import { ReadingProgress } from "@/components/article/reading-progress";
import { ArticleReadingTools } from "@/components/article/article-reading-tools";
import { Container } from "@/components/ui/container";
import { getCategoryLabel } from "@/config/categories";
import { getArticleDisplayIntro } from "@/lib/article-utils";
import { buildArticleJsonLd, buildArticleMetadata } from "@/lib/article-seo";
import { buildArticleMarkdown, getArticleOutline } from "@/lib/markdown";
import { extractArticleLocation } from "@/lib/article-insights";
import { getUniqueArticleImages, hasEditorialImage } from "@/lib/article-image";
import { formatPublicationDate } from "@/lib/date-utils";
import { getArticleBySlug, getRelatedArticles } from "@/services/articles.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) notFound();
  return buildArticleMetadata(article);
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) notFound();

  const related = await getRelatedArticles(article.id);
  const uniqueDisplayArticles = getUniqueArticleImages([article, ...related]);
  const uniqueById = new Map(uniqueDisplayArticles.map((item) => [item.id, item]));
  for (const item of [article, ...related]) {
    const unique = uniqueById.get(item.id);
    if (unique) Object.assign(item, unique);
  }
  const outline = getArticleOutline(buildArticleMarkdown(article));
  const location = extractArticleLocation(article);
  const readingOutline = [...new Set(outline)];
  const hasCover = hasEditorialImage(article);

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildArticleJsonLd(article)) }} />
    <ReadingProgress />
    <AnalyticsBeacon eventType="page_view" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} category={article.category} />
    <Container className="article-page-shell py-[var(--space-page-y)]">
      <article className="article-page mx-auto max-w-[1240px]">
        <nav className="article-breadcrumb" aria-label="Fil d’Ariane"><Link href="/">Accueil</Link><span aria-hidden="true">/</span><Link href={`/${article.category}`}>{getCategoryLabel(article.category)}</Link><span aria-hidden="true">/</span><span aria-current="page">Lecture</span></nav>
        <header className="article-hero article-hero--consistent">
          <div className="article-hero__rubric"><CategoryBadge category={article.category} /><EditorialBadge badge={article.badge} />{location ? <span className="article-location">{location}</span> : null}</div>
          <h1>{article.title}</h1>
          <p className="article-hero__intro">{getArticleDisplayIntro(article)}</p>
          <div className="article-hero__utility">
            <div className="article-hero__byline">
              <p className="article-hero__author">Par la rédaction de Bobo News</p>
              <p><time dateTime={article.publishedAt}>{formatPublicationDate(article.publishedAt, "article")}</time>{article.updatedAt ? <span> · Mis à jour le <time dateTime={article.updatedAt}>{new Date(article.updatedAt).toLocaleDateString("fr-FR")}</time></span> : null}</p>
            </div>
            <ShareArticleButton title={article.title} slug={article.slug} excerpt={article.excerpt} />
          </div>
          <ArticleReadingTools readingTime={article.readingTime} />
        </header>
        <AdSlot slot="article_top" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="my-6 sm:my-8" />
        {hasCover ? <div className="article-cover article-cover--immersive" aria-label={`Image principale : ${article.title}`}>
          <ArticleImage src={article.imageUrl} alt={article.imageAlt ?? article.title} category={article.category} imageKind={article.imageKind} imageCredit={article.imageCredit} imageSource={article.imageSource} ratio="hero" priority showCredit id={article.id} slug={article.slug} title={article.title} tags={article.tags} />
        </div> : null}
        <ArticleKeyFacts article={article} />
        <div className="article-layout">
          <div className="article-column">
            <ArticleBody article={article} />
            {article.sourceDisplay !== "hidden" && (article.sources?.length || article.sourceName) ? <section className="article-source-note" aria-label="Sources de l’article"><ArticleSource article={article} /></section> : null}
            <section className="article-author-card" aria-label="Auteur de l’article"><div className="article-author-card__avatar" aria-hidden="true">BN</div><div><p className="article-rail__label">Rédaction</p><h2>Bobo News</h2><p>Une rédaction indépendante qui privilégie les faits, le contexte et la clarté.</p></div></section>
          </div>
          <ArticleReadingRail sections={readingOutline} />
        </div>
        <AdSlot slot="article_middle" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="my-8 sm:my-10" />
        <RelatedArticles articles={related} />
        <AdSlot slot="article_bottom" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="mt-8 sm:mt-10" />
      </article>
    </Container>
    <ArticleAssistantPlaceholder article={{ title: article.title, slug: article.slug, excerpt: article.excerpt, content: article.content, category: article.category }} />
  </>;
}
