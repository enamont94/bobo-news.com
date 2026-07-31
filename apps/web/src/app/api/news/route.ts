import { NextResponse } from "next/server";
import {
  fetchNewsArticlesWithFallback,
  isNewsSearchConfigured,
} from "@/lib/news/serper-news-search";
import { buildEditorialQuery, buildUserQuery, getCategoryLabel } from "@/lib/news/queries";
import type { NewsCategorySlug } from "@/lib/news/types";
import { NEWS_CATEGORIES } from "@/lib/news/queries";

const MAX_USER_QUERY_LENGTH = 200;
const MAX_START = 91;

type RouteQuery = {
  category?: string;
  q?: string;
  start?: string;
};

function isNewsCategory(value?: string): value is NewsCategorySlug {
  return Boolean(value && NEWS_CATEGORIES.some((c) => c.slug === value));
}

function parseStart(raw?: string): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, MAX_START);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params = url.searchParams as unknown as RouteQuery;

  const category = isNewsCategory(params.category ?? undefined) ? (params.category as NewsCategorySlug) : "a-la-une";
  const categoryLabel = getCategoryLabel(category);

  const userInput = (params.q ?? "").trim();
  const start = parseStart(params.start);

  if (!isNewsSearchConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: "La recherche d'actualités n'est pas configurée.",
        configured: false,
        articles: [],
      },
      { status: 503 },
    );
  }

  if (userInput && userInput.length > MAX_USER_QUERY_LENGTH) {
    return NextResponse.json(
      { ok: false, error: "La recherche est trop longue.", articles: [] },
      { status: 400 },
    );
  }

  const query = userInput ? buildUserQuery(userInput, category) : buildEditorialQuery(category);

  try {
    const result = await fetchNewsArticlesWithFallback({
      category,
      categoryLabel,
      query,
      start,
    });

    return NextResponse.json({
      ok: true,
      articles: result.articles,
      nextCursor: result.nextCursor,
      totalEstimate: result.totalEstimate,
      category,
      categoryLabel,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Erreur inattendue.",
        articles: [],
      },
      { status: 500 },
    );
  }
}
