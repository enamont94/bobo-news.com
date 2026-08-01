import { NextResponse } from "next/server";
import { resolveBestArticleImage, buildImageSearchQuery } from "@/lib/article-image-resolver";
import type { CategorySlug } from "@/lib/types";
import { parseImageSearchRequest } from "@/lib/server/image-search-middleware";

type ResolveRequest = {
  title?: string;
  slug?: string;
  category?: string;
  tags?: string[];
  excerpt?: string;
  sourceUrl?: string;
  sourceName?: string;
};

export async function POST(request: Request) {
  try {
    const body: ResolveRequest = await request.json().catch(() => ({}));

    if (!body.title && !body.sourceUrl) {
      return NextResponse.json({
        ok: false,
        error: "Fournissez au moins un titre ou une URL source pour résoudre l'image.",
      }, { status: 400 });
    }

    if (body.title) parseImageSearchRequest({ topic: body.title });

    const article = {
      id: body.slug ?? body.title ?? "auto-resolve",
      slug: body.slug ?? body.title ?? "auto-resolve",
      title: body.title ?? "",
      category: (body.category as CategorySlug) ?? "international",
      tags: body.tags ?? [],
      sourceName: body.sourceName,
      sourceUrl: body.sourceUrl,
      excerpt: body.excerpt ?? "",
      imageUrl: undefined,
      imageAlt: undefined,
      imageCredit: undefined,
      imageSource: undefined,
      imageKind: undefined,
    };

    const resolution = await resolveBestArticleImage(article);

    return NextResponse.json({
      ok: true,
      imageUrl: resolution.imageUrl,
      imageAlt: resolution.imageAlt,
      imageCredit: resolution.imageCredit ?? null,
      imageSource: resolution.imageSource ?? null,
      imageKind: resolution.imageKind,
      provider: resolution.provider ?? null,
      confidence: resolution.confidence,
      detectedTheme: resolution.imageTheme,
      query: buildImageSearchQuery(article),
    });
  } catch (error) {
    console.error(JSON.stringify({ event: "admin_image_resolve_failed", reason: error instanceof Error ? error.name : "unknown" }));
    return NextResponse.json(
      {
        ok: false,
        error: "La recherche d’image a échoué. Consultez les logs serveur.",
      },
      { status: 500 }
    );
  }
}
