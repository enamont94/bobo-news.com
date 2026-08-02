import { NextResponse } from "next/server";
import { fetchNewsArticlesWithFallback } from "@/lib/news/serper-news-search";
import { buildEditorialQuery, buildUserQuery, getCategoryLabel, NEWS_CATEGORIES } from "@/lib/news/queries";
import type { NewsCategorySlug } from "@/lib/news/types";

const MAX_USER_QUERY_LENGTH = 200;
const MAX_START = 91;

function isNewsCategory(value?: string): value is NewsCategorySlug {
  return Boolean(value && NEWS_CATEGORIES.some((category) => category.slug === value));
}

function parseStart(raw?: string) {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, MAX_START);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const category = isNewsCategory(url.searchParams.get("category") ?? undefined)
    ? url.searchParams.get("category") as NewsCategorySlug
    : "a-la-une";
  const categoryLabel = getCategoryLabel(category);
  const userInput = (url.searchParams.get("q") ?? "").trim();
  const start = parseStart(url.searchParams.get("start") ?? undefined);

  // Une requête trop longue ne doit ni exposer un détail technique ni provoquer
  // un appel externe disproportionné. Le client reçoit une réponse exploitable.
  if (userInput.length > MAX_USER_QUERY_LENGTH) {
    return NextResponse.json({ ok: true, articles: [], nextCursor: null, totalEstimate: 0, mode: "local" });
  }

  const query = userInput ? buildUserQuery(userInput, category) : buildEditorialQuery(category);

  try {
    const result = await fetchNewsArticlesWithFallback({ category, categoryLabel, query, start });
    return NextResponse.json({ ok: true, ...result, category, categoryLabel });
  } catch (error) {
    console.error("[Bobo News news route] fallback_failed", error instanceof Error ? error.message : "unknown_error");
    // Le contrat public reste positif : l'interface peut afficher son état
    // local/empty sans transformer une panne fournisseur en page d'erreur.
    return NextResponse.json({ ok: true, articles: [], nextCursor: null, totalEstimate: 0, mode: "local", message: "Recherche momentanément indisponible." });
  }
}
