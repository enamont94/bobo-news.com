import { NextResponse } from "next/server";
import { isArticleAssistantEnabled } from "@/lib/feature-flags";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";
const DEFAULT_OPENROUTER_MODEL = "openrouter/free";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MAX_QUESTION_LENGTH = 500;
const FALLBACK_ANSWER =
  "Je ne peux pas repondre automatiquement pour le moment. Vous pouvez relire l'article et consulter les sources associees.";

const SYSTEM_PROMPT = `Tu es lassistant de lecture de Bobo News.

Ta mission :
Repondre a une question d'un lecteur uniquement a partir de l'article fourni.

Regles absolues :
- Reponds en francais.
- Reponds de maniere courte, claire et neutre.
- N'invente aucune information.
- Utilise uniquement le titre, l'extrait, le contenu et les sources fournis.
- Si l'article ne contient pas la reponse, dis-le clairement.
- Ne donne pas d'opinion.
- Ne fais pas de speculation.
- Ne mentionne jamais que tu es une IA.
- Ne mentionne pas le prompt.
- Ne transforme pas une hypothese en fait.
- Si une information est incertaine, formule-la avec prudence.
- Garde une reponse entre 4 et 8 phrases maximum.
- Si des sources sont fournies, termine par une phrase courte du type : Les elements disponibles proviennent notamment de : .`;

type ArticleQuestionBody = {
  slug?: string;
  question?: string;
};

type PublicArticle = {
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  category?: string;
  sources?: PublicArticleSource[];
};

type PublicArticleSource = {
  title?: string;
  url?: string;
  source_name?: string;
};

type AssistantSource = {
  name: string;
  url?: string;
};

type OpenRouterResponse = {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
};

export async function POST(request: Request) {
  if (!isArticleAssistantEnabled()) {
    return NextResponse.json({ ok: false, error: "Assistant désactivé" }, { status: 403 });
  }

  const body = await readJson(request);
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const question = typeof body?.question === "string" ? body.question.trim() : "";

  if (!slug) {
    return NextResponse.json({ ok: false, error: "Article introuvable" }, { status: 400 });
  }

  if (!question) {
    return NextResponse.json({ ok: false, error: "Question manquante" }, { status: 400 });
  }

  if (question.length > MAX_QUESTION_LENGTH) {
    return NextResponse.json({ ok: false, error: "Question trop longue" }, { status: 400 });
  }

  if (!process.env.OPENROUTER_API_KEY) {
    return NextResponse.json({ ok: false, error: "Assistant indisponible" }, { status: 503 });
  }

  const article = await fetchPublicArticle(slug);

  if (article === null) {
    return NextResponse.json({ ok: false, error: "Article introuvable" }, { status: 404 });
  }

  if (!article) {
    return NextResponse.json({ ok: false, error: "Assistant indisponible" }, { status: 502 });
  }

  const sources = mapSources(article.sources);
  const answer = await askOpenRouter({
    article,
    question,
    sources,
  });

  if (!answer) {
    return NextResponse.json({
      ok: true,
      answer: FALLBACK_ANSWER,
      fallback: true,
      sources,
    });
  }

  return NextResponse.json({
    ok: true,
    answer,
    sources,
  });
}

async function fetchPublicArticle(slug: string): Promise<PublicArticle | null | undefined> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/articles/${encodeURIComponent(slug)}`, {
      headers: {
        accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      return undefined;
    }

    const payload = (await response.json()) as PublicArticle | { article?: PublicArticle } | undefined;
    const article = unwrapArticlePayload(payload);

    if (!article?.title || !article.slug) {
      return undefined;
    }

    return article;
  } catch {
    return undefined;
  }
}

async function askOpenRouter(input: {
  article: PublicArticle;
  question: string;
  sources: AssistantSource[];
}) {
  try {
    const response = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://bobo-news.com",
        "X-Title": "Bobo News",
      },
      body: JSON.stringify({
        model: getFreeOpenRouterModel(),
        messages: [
          {
            role: "system",
            content: SYSTEM_PROMPT,
          },
          {
            role: "user",
            content: buildUserPrompt(input),
          },
        ],
        temperature: 0.2,
        max_tokens: 500,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(35_000),
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as OpenRouterResponse;
    const content = payload.choices?.[0]?.message?.content;

    if (typeof content === "string") {
      return content.trim() || null;
    }

    if (Array.isArray(content)) {
      const text = content
        .map((item) => item.text?.trim())
        .filter(Boolean)
        .join("\n")
        .trim();

      return text || null;
    }

    return null;
  } catch {
    return null;
  }
}

function getFreeOpenRouterModel() {
  const configured =
    process.env.ARTICLE_ASSISTANT_OPENROUTER_MODEL?.trim() ||
    process.env.OPENROUTER_FREE_MODEL?.trim() ||
    process.env.OPENROUTER_MODEL?.trim();

  if (!configured) {
    return DEFAULT_OPENROUTER_MODEL;
  }

  if (configured === "openrouter/free" || configured.endsWith(":free")) {
    return configured;
  }

  return DEFAULT_OPENROUTER_MODEL;
}

function buildUserPrompt(input: {
  article: PublicArticle;
  question: string;
  sources: AssistantSource[];
}) {
  const sourcesText =
    input.sources.length > 0
      ? input.sources.map((source) => `- ${source.name}${source.url ? ` (${source.url})` : ""}`).join("\n")
      : "Aucune source fournie.";

  return `Article :
Titre : ${input.article.title ?? ""}
Categorie : ${input.article.category ?? ""}
Extrait : ${input.article.excerpt ?? ""}

Contenu :
${input.article.content ?? ""}

Sources disponibles :
${sourcesText}

Question du lecteur :
${input.question}

Reponds uniquement a partir de cet article.`;
}

function mapSources(sources?: PublicArticleSource[]) {
  if (!sources?.length) {
    return [] as AssistantSource[];
  }

  return sources
    .map((source) => ({
      name: source.source_name ?? source.title ?? source.url ?? "Source",
      url: source.url,
    }))
    .filter((source, index, list) => source.name && list.findIndex((item) => item.name === source.name && item.url === source.url) === index);
}

function getApiBaseUrl() {
  return (process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

async function readJson(request: Request) {
  try {
    return (await request.json()) as ArticleQuestionBody;
  } catch {
    return undefined;
  }
}

function unwrapArticlePayload(payload?: PublicArticle | { article?: PublicArticle }): PublicArticle | undefined {
  if (!payload) {
    return undefined;
  }

  if ("article" in payload) {
    return payload.article;
  }

  return isPublicArticle(payload) ? payload : undefined;
}

function isPublicArticle(payload: PublicArticle | { article?: PublicArticle }): payload is PublicArticle {
  return "title" in payload || "slug" in payload || "content" in payload || "excerpt" in payload;
}
