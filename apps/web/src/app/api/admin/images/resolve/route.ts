import { NextResponse } from "next/server";
import { buildImageSearchQuery } from "@/lib/article-image-resolver";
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

    const query = buildImageSearchQuery(article);

    return NextResponse.json({
      ok: true,
      imageUrl: null,
      imageAlt: null,
      imageCredit: null,
      imageSource: null,
      imageKind: null,
      reviewRequired: true,
      googleImagesUrl: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`,
      wikimediaUrl: `https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(query)}&title=Special:MediaSearch&type=image`,
      query,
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
