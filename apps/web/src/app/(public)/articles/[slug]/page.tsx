import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/ads/ad-slot";
import { ArticleBody } from "@/components/article/article-body";
import { ArticleReadingRail } from "@/components/article/article-reading-rail";
import { ArticleMeta } from "@/components/article/article-meta";
import { CategoryBadge } from "@/components/article/category-badge";
import { ContentNatureBadge } from "@/components/article/content-nature-badge";
import { EditorialBadge } from "@/components/article/editorial-badge";
import { RelatedArticles } from "@/components/article/related-articles";
import { ShareLinks } from "@/components/social/share-links";
import { LiveFollowLinks } from "@/components/social/live-follow-links";
import { getArticleSeoOverride } from "@/services/article-seo.service";
import { ArticleAssistantPlaceholder } from "@/components/assistant/article-assistant-placeholder";
import { ArticleImage } from "@/components/media/article-image";
import { ReadingProgress } from "@/components/article/reading-progress";
import { ArticleReadingTools } from "@/components/article/article-reading-tools";
import { Container } from "@/components/ui/container";
import { getCategoryLabel } from "@/config/categories";
import { getArticleDisplayIntro } from "@/lib/article-utils";
import { buildArticleJsonLd, buildArticleMetadata, getArticleCanonical } from "@/lib/article-seo";
import { buildArticleMarkdown, getArticleOutline } from "@/lib/markdown";
import { extractArticleLocation } from "@/lib/article-insights";
import { getUniqueArticleImages } from "@/lib/article-image";
import { getAllArticles, getArticleBySlug, getRelatedArticles } from "@/services/articles.service";

// Articles are published continuously. Rendering a snapshot of the whole
// catalogue at build time can leave broken pages cached after publication.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  // Réglages de partage saisis dans l'administration (vides : générés depuis le contenu).
  const seo = await getArticleSeoOverride(slug);
  return buildArticleMetadata({
    ...article,
    ...(seo?.seoTitle ? { seoTitle: seo.seoTitle } : {}),
    ...(seo?.seoDescription ? { seoDescription: seo.seoDescription } : {}),
    ...(seo?.seoImageUrl ? { seoImageUrl: seo.seoImageUrl } : {}),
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
  const uniqueDisplayArticles = getUniqueArticleImages([article, ...related, ...latest, ...trending]);
  const uniqueById = new Map(uniqueDisplayArticles.map((item) => [item.id, item]));
  for (const item of [article, ...related, ...latest, ...trending]) {
    const unique = uniqueById.get(item.id);
    if (unique) Object.assign(item, unique);
  }
  const outline = getArticleOutline(buildArticleMarkdown(article));
  const location = extractArticleLocation(article);
  const readingOutline = [...new Set(outline)];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildArticleJsonLd(article)) }} />
      <ReadingProgress />
      <div className="article-assistant-layout">
      <Container className="article-page-shell py-[var(--space-page-y)]">
        <article className="mx-auto max-w-[1280px] px-0">
          <nav className="article-breadcrumb" aria-label="Fil d’Ariane"><Link href="/">Accueil</Link><span aria-hidden="true">/</span><Link href={`/${article.category}`}>{getCategoryLabel(article.category)}</Link><span aria-hidden="true">/</span><span aria-current="page">Lecture</span></nav>
          <header className="article-hero article-hero--consistent space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryBadge category={article.category} />
              <ContentNatureBadge title={article.title} tags={article.tags} badge={article.badge} />
              <EditorialBadge badge={article.badge} />
              {location ? <span className="article-location"><span aria-hidden="true">•</span>{location}</span> : null}
            </div>
            <h1 className="max-w-5xl text-[clamp(2.5rem,6vw,4.5rem)] font-bold leading-[0.98] tracking-[-0.035em] text-neutral-950">{article.title}</h1>
            <p className="max-w-3xl text-lg leading-8 text-neutral-700 sm:text-xl sm:leading-9">{getArticleDisplayIntro(article)}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-neutral-200 py-4">
              <ArticleMeta article={article} mode="article" />
              <span className="text-xs font-medium text-neutral-600">{article.authorName ? `Par ${article.authorName}, pour Bobo News` : "Par la rédaction de Bobo News"}</span>
            </div>
            <ArticleReadingTools readingTime={article.readingTime} />
            <ShareLinks canonical={getArticleCanonical(article)} title={article.title} excerpt={article.excerpt} />
          </header>
          <AdSlot slot="article_top" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="my-6 sm:my-8" />
          <div className="article-cover article-cover--immersive relative overflow-hidden" aria-label={`Image principale : ${article.title}`}>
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
          {article.videoUrl ? (
            <figure className="article-video">
              {/\/media\//.test(article.videoUrl) ? (
                <video src={article.videoUrl} controls preload="metadata" playsInline />
              ) : (
                <iframe src={article.videoUrl} title={`Vidéo : ${article.title}`} allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" />
              )}
            </figure>
          ) : null}
          <div className="article-layout mt-10 sm:mt-14">
            <ArticleReadingRail title={article.title} slug={article.slug} excerpt={article.excerpt} readingTime={article.readingTime} sections={readingOutline} latestArticles={latest} trendingArticles={trending} />
            <div className="article-column"><ArticleBody article={article} midContent={<AdSlot slot="article_middle" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} fallback="partner" />} lateContent={<AdSlot slot="article_middle_2" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} />} /></div>
          </div>
          {article.updatedAt ? <p className="article-source-note text-xs text-neutral-500">Mis à jour le {new Date(article.updatedAt).toLocaleDateString("fr-FR")}</p> : null}
          <section className="article-share-end" aria-label="Partager et suivre Bobo News">
            <ShareLinks canonical={getArticleCanonical(article)} title={article.title} excerpt={article.excerpt} />
            <LiveFollowLinks title="Suivez Bobo News" />
          </section>
          <section className="article-author-card" aria-label="Auteur de l’article"><div className="article-author-card__avatar" aria-hidden="true">BN</div><div><p className="article-rail__label">Rédaction</p><h2>Bobo News</h2><p>Une rédaction indépendante qui privilégie les faits, le contexte et la clarté.</p></div></section>
          <AdSlot slot="article_before_related" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="my-8 sm:my-10" />
          <RelatedArticles articles={related} />
          <AdSlot slot="article_bottom" pagePath={`/articles/${article.slug}`} articleSlug={article.slug} className="mt-8 sm:mt-10" />
        </article>
      </Container>
      <ArticleAssistantPlaceholder
        key={article.slug}
        article={{
          title: article.title,
          slug: article.slug,
          excerpt: article.excerpt,
          content: article.content,
          category: article.category,
        }}
      />
      </div>
    </>
  );
}
