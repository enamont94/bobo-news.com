import { NextResponse } from "next/server";
import { resolveBestArticleImage } from "@/lib/article-image-resolver";
import type { CategorySlug } from "@/lib/types";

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

    const resolved = await resolveBestArticleImage(article);

    const suggestions: Array<{ url: string; kind: string; label: string }> = [];

    if (resolved.imageUrl) {
      let label = "Fallback éditorial";
      if (resolved.imageKind === "source") {
        label = `Source / OG: ${resolved.provider ?? "rss"}`;
      } else if (resolved.imageKind === "stock") {
        label = `Stock: ${resolved.provider ?? "local"}`;
      }

      suggestions.push({
        url: resolved.imageUrl,
        kind: resolved.imageKind,
        label,
      });
    }

    return NextResponse.json({
      ok: true,
      detectedTheme: resolved.imageTheme ?? null,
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
