import { NextResponse } from "next/server";
import { getAdminArticlesFromWorker, updateAdminArticle } from "@/lib/admin-articles-api";
import { resolveBestArticleImage } from "@/lib/article-image-resolver";
import type { ArticleStatus, CategorySlug } from "@/lib/types";

export async function POST() {
  try {
    const rawArticles = await getAdminArticlesFromWorker();
    const articles = Array.isArray(rawArticles) ? rawArticles : [];
    
    let processedCount = 0;
    let backfilledCount = 0;
    const details = [];

    for (const article of articles) {
      const id = String(article.id);
      const imageUrl = (article.image_url ?? article.imageUrl) as string | undefined;
      const imageKind = (article.image_kind ?? article.imageKind) as string | undefined;
      
      if (!imageUrl || imageKind === "fallback") {
        processedCount++;
        
        const tags = Array.isArray(article.tags) 
          ? article.tags 
          : typeof article.tags === "string" 
            ? (article.tags as string).split(",").map(t => t.trim()).filter(Boolean)
            : [];
            
        const articleToResolve = {
          id,
          slug: (article.slug ?? id) as string,
          title: (article.title ?? "") as string,
          category: (article.category ?? "france") as CategorySlug,
          tags,
          sourceName: (article.source_name ?? article.sourceName) as string | undefined,
          sourceUrl: (article.source_url ?? article.sourceUrl) as string | undefined,
          excerpt: (article.excerpt ?? article.chapo ?? "") as string,
        };

        const resolution = await resolveBestArticleImage(articleToResolve);
        
        if (resolution.imageUrl && resolution.imageKind !== "fallback") {
          const payload = {
            title: articleToResolve.title,
            slug: articleToResolve.slug,
            excerpt: articleToResolve.excerpt,
            content: (article.content ?? "") as string,
            category: articleToResolve.category,
            status: (article.status ?? "draft") as ArticleStatus,
            publishedAt: (article.published_at ?? article.publishedAt) as string | undefined,
            score: (article.score ?? undefined) as number | undefined,
            badge: (article.badge ?? undefined) as string | undefined,
            tags,
            seoTitle: (article.seo_title ?? article.seoTitle) as string | undefined,
            seoDescription: (article.seo_description ?? article.seoDescription) as string | undefined,
            imageUrl: resolution.imageUrl,
            imageAlt: resolution.imageAlt,
            imageCredit: resolution.imageCredit,
            imageSource: resolution.imageSource,
            imageKind: resolution.imageKind,
            sourceName: articleToResolve.sourceName,
            sourceUrl: articleToResolve.sourceUrl,
          };
          
          await updateAdminArticle(id, payload);
          backfilledCount++;
          details.push({
            id,
            title: payload.title,
            category: payload.category,
            imageUrl: resolution.imageUrl,
            imageKind: resolution.imageKind,
            provider: resolution.provider,
            confidence: resolution.confidence,
          });
        }
      }
    }

    return NextResponse.json({
      ok: true,
      processedCount,
      backfilledCount,
      details,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Erreur inattendue lors du backfill.",
      },
      { status: 500 }
    );
  }
}
