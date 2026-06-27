import { OPENROUTER_MODELS } from "./config";
import type { GeneratedArticle, NewsTopic } from "./types";

function strictJsonPrompt(topic: NewsTopic) {
  return [
    {
      role: "system",
      content:
        "Tu es le moteur editorial de BoboNews. Tu ecris en francais. Tu ne dois jamais inventer de faits. Tu dois utiliser uniquement les resumes de sources fournis. Tu retournes uniquement du JSON strict, sans Markdown, sans texte autour.",
    },
    {
      role: "user",
      content: JSON.stringify({
        task: "Generate a verified French news article package from source summaries only.",
        rules: [
          "Do not invent facts.",
          "Only write facts present in at least one provided source summary.",
          "If a fact is only present in one source, attribute it cautiously.",
          "Return strict JSON only.",
          "Generate SEO metadata, social captions and an image prompt.",
          "Keep optional AI image generation as paid feature.",
        ],
        requiredJsonShape: {
          article: {
            title: "string",
            slug: "string",
            metaDescription: "string",
            category: "string",
            excerpt: "string",
            author: "Bobo News",
            readTimeMinutes: "number",
            h1: "string",
            sections: [{ h2: "string", paragraphs: ["string"] }],
            conclusion: "string",
            faq: [{ question: "string", answer: "string" }],
            tags: ["string"],
          },
          seo: {
            title: "string",
            canonicalSlug: "string",
            openGraphTitle: "string",
            openGraphDescription: "string",
            twitterTitle: "string",
            twitterDescription: "string",
            schemaType: "NewsArticle",
          },
          social: {
            x: "string",
            linkedin: "string",
            facebook: "string",
            instagram: "string",
            threads: "string",
            telegram: "string",
          },
          image: {
            prompt: "string",
            aiGenerationOptionalPaidFeature: true,
          },
        },
        topic: {
          id: topic.id,
          title: topic.title,
          keywords: topic.keywords,
          sources: topic.sources.map((source) => ({
            sourceName: source.sourceName,
            title: source.title,
            summary: source.summary,
            url: source.url,
            publishedAt: source.publishedAt,
          })),
        },
      }),
    },
  ];
}

function parseStrictJson(content: string) {
  const trimmed = content.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(trimmed);
}

type OpenRouterGeneratedPayload = Omit<GeneratedArticle, "topicId" | "status" | "image" | "sources"> & {
  image: {
    prompt: string;
    aiGenerationOptionalPaidFeature?: true;
  };
};

export async function generateWithOpenRouter(topic: NewsTopic): Promise<OpenRouterGeneratedPayload> {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    throw new Error("Missing OPENROUTER_API_KEY");
  }

  let lastError: unknown;

  for (const model of OPENROUTER_MODELS) {
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.OPENROUTER_SITE_URL ?? "http://localhost:3000",
          "X-Title": process.env.OPENROUTER_APP_NAME ?? "BoboNews",
        },
        body: JSON.stringify({
          model,
          messages: strictJsonPrompt(topic),
          temperature: 0.2,
          response_format: { type: "json_object" },
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenRouter ${model} failed: ${response.status} ${await response.text()}`);
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;

      if (!content || typeof content !== "string") {
        throw new Error(`OpenRouter ${model} returned empty content`);
      }

      return {
        ...parseStrictJson(content),
        model,
        fallbackUsed: model !== OPENROUTER_MODELS[0],
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All OpenRouter models failed");
}
