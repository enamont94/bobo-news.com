import { NextResponse } from "next/server";
import { isArticleAssistantEnabled } from "@/lib/feature-flags";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";
const MAX_QUESTION_LENGTH = 500;

type ArticleQuestionBody = {
  slug?: string;
  question?: string;
  history?: Array<{ question?: string; answer?: string }>;
};

/**
 * Question d'un lecteur sur un article. La réponse est produite par le Worker
 * (moteur IA gratuit Cloudflare Workers AI, OpenRouter en secours facultatif),
 * à partir du seul contenu de l'article publié.
 */
export async function POST(request: Request) {
  if (!isArticleAssistantEnabled()) {
    return NextResponse.json({ ok: false, error: "Assistant désactivé." }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as ArticleQuestionBody | null;
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const question = typeof body?.question === "string" ? body.question.trim() : "";

  if (!slug) return NextResponse.json({ ok: false, error: "Article introuvable." }, { status: 400 });
  if (!question) return NextResponse.json({ ok: false, error: "Écrivez votre question." }, { status: 400 });
  if (question.length > MAX_QUESTION_LENGTH) return NextResponse.json({ ok: false, error: "Question trop longue (500 caractères maximum)." }, { status: 400 });

  const history = Array.isArray(body?.history)
    ? body.history.slice(-3).map((turn) => ({ question: String(turn?.question ?? "").slice(0, 300), answer: String(turn?.answer ?? "").slice(0, 600) }))
    : [];

  try {
    const response = await fetch(`${getApiBaseUrl()}/articles/ask`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        // Transmet l'adresse du lecteur pour la limite de questions par heure.
        "x-forwarded-for": request.headers.get("x-forwarded-for") ?? "",
      },
      body: JSON.stringify({ slug, question, history }),
      cache: "no-store",
      signal: AbortSignal.timeout(55_000),
    });
    const payload = (await response.json().catch(() => null)) as { ok?: boolean; answer?: string; error?: string } | null;
    if (!response.ok || !payload?.ok || !payload.answer) {
      return NextResponse.json({ ok: false, error: payload?.error ?? "L'assistant est momentanément indisponible. Réessayez dans un instant." }, { status: response.status >= 400 ? response.status : 502 });
    }
    return NextResponse.json({ ok: true, answer: payload.answer }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "L'assistant ne répond pas. Réessayez dans un instant." }, { status: 504 });
  }
}

function getApiBaseUrl() {
  return (process.env.BOBONEWS_API_URL ?? process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}
