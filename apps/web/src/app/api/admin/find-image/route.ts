import { NextResponse } from "next/server";
import { extractOpenGraphImage } from "@/lib/server/og-image";
import { resolveBestArticleImage } from "@/lib/article-image-resolver";
import type { Article, CategorySlug } from "@/lib/types";

type FindImageRequest = {
  title?: string;
  slug?: string;
  category?: string;
  tags?: string[];
  sourceUrl?: string;
  sourceName?: string;
  id?: string;
};

export async function POST(request: Request) {
  try {
    const body: FindImageRequest = await request.json().catch(() => ({}));
    if (!body.title && !body.sourceUrl) {
      return NextResponse.json({
        ok: false,
        error: "Fournissez au moins un titre ou une sourceUrl.",
      });
    }

    const article = {
      id: body.id ?? body.slug ?? body.title ?? "auto-find",
      slug: body.slug ?? body.title ?? "auto-find",
      title: body.title ?? "",
      category: (body.category as CategorySlug) ?? "international",
      tags: body.tags ?? [],
      sourceName: body.sourceName,
      sourceUrl: body.sourceUrl,
      imageUrl: undefined,
      imageAlt: undefined,
      imageCredit: undefined,
      imageSource: undefined,
      imageKind: undefined,
    };

    let ogResult: { url: string; source: string } | null = null;

    if (body.sourceUrl) {
      const og = await extractOpenGraphImage(body.sourceUrl);
      if (og) {
        ogResult = { url: og.url, source: og.source };
      }
    }

    const local = resolveBestArticleImage(article);

    const suggestions: Array<{ url: string; kind: string; label: string }> = [];

    if (ogResult) {
      suggestions.push({
        url: ogResult.url,
        kind: "source",
        label: `OG: ${ogResult.source}`,
      });
    }

    if (local.imageUrl && local.imageKind !== "source") {
      suggestions.push({
        url: local.imageUrl,
        kind: local.imageKind,
        label: local.imageKind === "fallback" ? "Fallback éditorial" : "Stock éditorial",
      });
    }

    return NextResponse.json({
      ok: true,
      detectedTheme: local.imageTheme ?? null,
      suggestions,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Erreur inattendue.",
      },
      { status: 500 },
    );
  }
}
