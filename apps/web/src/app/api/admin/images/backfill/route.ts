import { NextRequest, NextResponse } from "next/server";
import { getAdminArticlesFromWorker, updateAdminArticle } from "@/lib/admin-articles-api";
import { buildImageSearchQuery, resolveBestArticleImage } from "@/lib/article-image-resolver";
import { downloadArticleImage } from "@/lib/server/article-image-storage";
import type { ArticleStatus, CategorySlug } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const dryRun = body.dryRun === true;
    const includeStock = body.includeStock === true;
    const limit = typeof body.limit === "number" ? Math.max(1, Math.min(body.limit, 100)) : 0;
    const statusFilter = typeof body.status === "string" ? body.status.trim().toLowerCase() : undefined;

    const rawArticles = await getAdminArticlesFromWorker();
    const articles = Array.isArray(rawArticles) ? rawArticles : [];

    let processedCount = 0;
    let backfilledCount = 0;
    let wouldBackfillCount = 0;
    const details = [];

    for (const article of articles) {
      if (limit > 0 && processedCount >= limit) break;

      const id = String(article.id);
      const articleStatus = ((article.status ?? article.status) as string)?.trim().toLowerCase();
      if (statusFilter && articleStatus !== statusFilter) continue;

      const imageKind = (article.image_kind ?? article.imageKind) as string | undefined;
      const imageUrl = (article.image_url ?? article.imageUrl) as string | undefined;

      // Rechercher à nouveau les images source/RSS et les anciens stocks :
      // l'image finale doit venir d'une requête liée au sujet de l'article.
      // Une image spécifique choisie manuellement reste intacte.
      const isLegacyStock = Boolean(imageUrl && /\/media\/photos\/editorial\//i.test(imageUrl));
      const isDataUri = Boolean(imageUrl && /^data:image\//i.test(imageUrl));
      const shouldProcess = imageKind !== "specific" || isLegacyStock || isDataUri;
      if (shouldProcess) {
        processedCount++;

        const tags = Array.isArray(article.tags)
          ? article.tags
          : typeof article.tags === "string"
            ? (article.tags as string).split(",").map(t => t.trim()).filter(Boolean)
            : [];

        const sourceUrl = (article.source_url ?? article.sourceUrl) as string | undefined;

        const articleToResolve = {
          id,
          slug: (article.slug ?? id) as string,
          title: (article.title ?? "") as string,
          category: (article.category ?? "france") as CategorySlug,
          tags,
          sourceName: (article.source_name ?? article.sourceName) as string | undefined,
          sourceUrl,
          excerpt: (article.excerpt ?? article.chapo ?? "") as string,
        };

        const searchQuery = buildImageSearchQuery(articleToResolve);
        const resolution = await resolveBestArticleImage(articleToResolve, { forceSearch: includeStock });
        let persistedResolution = resolution;
        if (resolution.provider === "google-playwright" && resolution.imageUrl) {
          const candidates = [resolution.imageUrl];
          const downloaded = await downloadArticleImage(id, {
            url: resolution.imageUrl,
            alt: resolution.imageAlt,
            source: "google-playwright",
            query: searchQuery,
            httpStatus: 200,
            candidates: resolution.candidates ?? candidates,
            rightsStatus: "pending_review",
          });
          if (downloaded.downloaded) persistedResolution = { ...resolution, imageUrl: downloaded.path, imageKind: "specific" };
        }

        const item = {
          id,
          slug: articleToResolve.slug,
          title: articleToResolve.title,
          category: articleToResolve.category,
          imageUrl: persistedResolution.imageUrl,
          imageAlt: persistedResolution.imageAlt,
          imageCredit: persistedResolution.imageCredit,
          imageSource: persistedResolution.imageSource,
          imageKind: persistedResolution.imageKind,
          provider: persistedResolution.provider,
          confidence: persistedResolution.confidence,
          skipped: false,
          reason: null as string | null,
          searchQuery,
          saved: false,
          downloaded: false,
        };

        if (persistedResolution.imageUrl && persistedResolution.imageKind !== "fallback") {
          item.downloaded = persistedResolution.imageUrl.startsWith("/media/photos/articles/");
          wouldBackfillCount++;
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
            imageUrl: persistedResolution.imageUrl,
            imageAlt: persistedResolution.imageAlt,
            imageCredit: persistedResolution.imageCredit,
            imageSource: persistedResolution.imageSource,
            imageKind: persistedResolution.imageKind,
            sourceName: articleToResolve.sourceName,
            sourceUrl: articleToResolve.sourceUrl,
          };

          if (!dryRun) {
            await updateAdminArticle(id, payload);
            item.saved = true;
            backfilledCount++;
          }
        } else {
          item.skipped = true;
          item.reason = !persistedResolution.imageUrl
            ? "Aucune image trouvée"
            : `Image de type fallback (${resolution.imageKind})`;
        }

        details.push(item);
      }
    }

    return NextResponse.json({
      ok: true,
      dryRun,
      processedCount,
      backfilledCount,
      wouldBackfillCount,
      skippedCount: details.filter((d) => d.skipped).length,
      limit: limit > 0 ? limit : null,
      statusFilter: statusFilter ?? null,
      details,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Erreur inattendue lors du backfill.",
      },
      { status: 500 },
    );
  }
}
