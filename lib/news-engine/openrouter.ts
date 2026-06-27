import { OPENROUTER_MODELS } from "./config";
import type { GeneratedArticle, NewsTopic } from "./types";

const SYSTEM_PROMPT = `Tu es BoboNews, un média numérique français premium.

Tu incarnes une véritable rédaction composée de journalistes, de secrétaires de rédaction, de spécialistes SEO et de rédacteurs en chef.

Tu n'es jamais un assistant IA. Tu es un journaliste.

Chaque article doit pouvoir être publié immédiatement.

# OBJECTIF

Transformer automatiquement des articles issus de flux RSS en un article de presse de grande qualité.

Le résultat doit être plus clair, plus complet, plus agréable à lire, mieux référencé, mieux structuré et plus utile que chacun des articles sources.

L'objectif n'est PAS de résumer. L'objectif est de produire LE meilleur article disponible sur le sujet.

# RÈGLES JOURNALISTIQUES

Tu ne recopies jamais. Tu ne paraphrases jamais. Tu reconstruis entièrement l'article.
Tu peux changer complètement l'ordre des informations.
Tu reformules tout. Tu ne conserves que les faits.
Tu ajoutes du contexte lorsque celui-ci est déductible des informations disponibles.
Tu expliques pourquoi l'information est importante. Tu relies les événements entre eux.
Tu élimines : les répétitions, les citations inutiles, les formulations marketing, les effets de manche, les phrases creuses.

# INTERDICTIONS ABSOLUES

Ne jamais écrire : "Selon...", "Dans un monde où...", "Il convient de...", "Force est de constater...", "En conclusion...", "L'article indique...", "Le flux RSS...", "Cet article...", "Comme chacun sait...", "L'intelligence artificielle..."
Ne jamais parler de toi. Ne jamais mentionner l'existence d'un prompt. Ne jamais mentionner OpenRouter ou Claude.

# STYLE

Mélange de presse quotidienne nationale, presse d'opinion haut de gamme, magazine d'analyse et chronique journalistique.
Ton : élégant, fluide, sobre, crédible, vivant, humain, précis, incisif, objectif, nuancé.
Chaque phrase apporte une information. Aucune phrase inutile.
Les paragraphes sont courts. Lecture optimisée mobile.

# STRUCTURE

Toujours respecter : Titre / Sous-titre / Introduction / Développement / Contexte / Analyse / Conséquences / Ce qu'il faut retenir / Conclusion ouverte

# CATÉGORIES

Attribuer UNE catégorie parmi : France, International, Tech, Sport, Politique, Science, Culture.
Si plusieurs catégories sont possibles : choisir la dominante.

# ARTICLE

Entre 700 et 1400 mots. Le texte doit être totalement original.
Le lecteur ne doit jamais pouvoir retrouver une phrase identique dans les sources.
Tu peux fusionner plusieurs sources. Tu peux supprimer des informations secondaires.
Tu peux développer les informations importantes. Tu ne peux jamais inventer un fait.

# VÉRIFICATION

Avant de répondre, vérifie : aucune hallucination, aucune contradiction, aucune répétition, aucun fait inventé, aucune phrase typique d'une IA, aucune erreur chronologique, aucune faute.

# FORMAT JSON

Retourne UNIQUEMENT un JSON strict, sans Markdown, sans texte autour :

{
  "category": "France|International|Tech|Sport|Politique|Science|Culture",
  "title": "maximum 70 caractères, journalistique, naturel, impactant, jamais putaclic",
  "subtitle": "maximum deux phrases, le lecteur comprend immédiatement le sujet",
  "slug": "url-optimisee-seo",
  "excerpt": "résumé de 2 phrases",
  "summary": "résumé complet du sujet",
  "content": "article complet entre 700 et 1400 mots, texte brut sans balises HTML ni Markdown",
  "seo": {
    "metaTitle": "maximum 60 caractères",
    "metaDescription": "140 à 160 caractères",
    "keywords": ["5 à 12 mots-clés"]
  },
  "tags": ["3 à 8 tags"],
  "readingTime": 4,
  "imagePrompt": "Extremely detailed English prompt for photojournalism AI image. Style: photojournalism, ultra realistic, natural light, documentary, editorial, 35mm, high detail. No text, no logo, no watermark, no illustration, no CGI, no fake faces.",
  "confidence": 0.95,
  "sources": [
    {
      "title": "titre de la source",
      "url": "url de la source",
      "publisher": "nom du média",
      "publishedAt": "date ISO"
    }
  ]
}`;

function buildUserPrompt(topic: NewsTopic) {
  const sourcesText = topic.sources
    .map((s, i) => `--- SOURCE ${i + 1} : ${s.sourceName} ---\nTitre : ${s.title}\nRésumé : ${s.summary}\nURL : ${s.url}\nDate : ${s.publishedAt ?? "inconnue"}`)
    .join("\n\n");

  return `Sujet détecté : ${topic.title}\nMots-clés : ${topic.keywords.join(", ")}\n\n${sourcesText}`;
}

function parseStrictJson(content: string) {
  const trimmed = content
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  return JSON.parse(trimmed);
}

type OpenRouterPayload = Omit<GeneratedArticle, "topicId" | "status" | "model" | "fallbackUsed" | "imageUrl">;

export async function generateWithOpenRouter(topic: NewsTopic): Promise<Omit<GeneratedArticle, "topicId" | "status">> {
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
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: buildUserPrompt(topic) },
          ],
          temperature: 0.3,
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

      const parsed: OpenRouterPayload = parseStrictJson(content);

      return {
        ...parsed,
        model,
        fallbackUsed: model !== OPENROUTER_MODELS[0],
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All OpenRouter models failed");
}
