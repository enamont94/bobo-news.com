/**
 * BoboNews - Image Generation via OpenRouter
 * Editorial image generation helpers.
 */

export type ImageStyle =
  | "media-premium"
  | "photo-realiste"
  | "bloomberg"
  | "illustration-editoriale"
  | "tech-futuriste"
  | "finance"
  | "geopolitique"
  | "sport"
  | "culture";

export type ImageRatio = "16:9" | "4:5" | "1:1";

export type ImageGenerationOptions = {
  style?: ImageStyle;
  ratio?: ImageRatio;
  category?: string;
};

export type GeneratedImage = {
  url: string;
  prompt: string;
  style: ImageStyle;
  altText: string;
  model: string;
  generatedAt: string;
};

export type ImageGenerationResult =
  | { success: true; image: GeneratedImage }
  | { success: false; error: string; fallback: boolean };

const STYLE_PROMPTS: Record<ImageStyle, string> = {
  "media-premium":
    "premium editorial media photography, professional journalism, cinematic lighting, high-end publication quality, sophisticated composition, neutral background, award-winning photojournalism style",
  "photo-realiste":
    "photorealistic, sharp focus, high resolution, natural lighting, documentary photography, candid, true-to-life colors, DSLR quality",
  bloomberg:
    "Bloomberg editorial style, financial news photography, corporate environment, cool blue tones, minimalist, professional, business magazine quality, clean composition",
  "illustration-editoriale":
    "editorial illustration, sophisticated graphic design, modern infographic style, clean vector art, Le Monde / New York Times illustration aesthetic, muted color palette",
  "tech-futuriste":
    "futuristic technology aesthetic, deep blue and teal tones, abstract data visualization, glowing interfaces, sci-fi editorial, clean and modern, digital art quality",
  finance:
    "financial editorial photography, stock market, economic charts, professional corporate environment, cool tones, polished business press style",
  geopolitique:
    "geopolitical editorial photography, world map, diplomatic setting, international relations, serious tone, documentary press quality",
  sport:
    "sports photography, dynamic action shot, motion blur, stadium atmosphere, dramatic lighting, L'Equipe editorial style, high energy",
  culture:
    "cultural editorial photography, artistic, museum quality, creative atmosphere, warm tones, cultural magazine aesthetic, sophisticated and nuanced",
};

const CATEGORY_CONTEXT: Record<string, string> = {
  France: "French environment, Parisian architecture, French society, domestic news",
  International: "global context, world affairs, international setting, diplomacy, geopolitics",
  Tech: "technology, digital innovation, modern workspace, startup, digital infrastructure",
  Sport: "sports arena, athletic competition, dynamic movement, championship",
  Politique: "political setting, parliament, governance, formal environment, election",
  Science: "laboratory, scientific research, discovery, innovation, healthcare, medical",
  Culture: "cultural venue, museum, arts, creative expression, cinema, music",
};

export function getRatioDimensions(ratio: ImageRatio): { width: number; height: number } {
  switch (ratio) {
    case "16:9":
      return { width: 1344, height: 768 };
    case "4:5":
      return { width: 1024, height: 1280 };
    case "1:1":
      return { width: 1024, height: 1024 };
  }
}

function normalize(text: string) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

export function generateImagePrompt(
  articleTitle: string,
  articleDescriptionOrOptions: string | ImageGenerationOptions = "",
  optionsArg: ImageGenerationOptions = {},
): string {
  const articleDescription =
    typeof articleDescriptionOrOptions === "string" ? articleDescriptionOrOptions : "";
  const options =
    typeof articleDescriptionOrOptions === "string" ? optionsArg : articleDescriptionOrOptions;
  const { style = "media-premium", category } = options;

  const categoryCtx = category ? CATEGORY_CONTEXT[category] ?? "" : "";
  const styleCtx = STYLE_PROMPTS[style];
  const combined = normalize(`${articleTitle} ${articleDescription}`);
  const titleCtx = `${articleTitle} ${articleDescription}`.replace(/[«»"]/g, "").replace(/\s+/g, " ").trim().slice(0, 120);

  const subjectHints: string[] = [];

  if (/(russie|moscou|kremlin|ukraine|kiev|kyiv|guerre|frappe|drone|missile|defense a?rienne|raffinerie|energie|infrastructure)/.test(combined)) {
    subjectHints.push("Moscow, Kremlin, Ukraine conflict context, energy infrastructure, drones, air defense, damaged industrial sites, war reporting");
  }
  if (/(paris|elysee|assemblee|senat|gouvernement|macron|ministre)/.test(combined)) {
    subjectHints.push("French political institutions, press conference, parliament, government building, formal political setting");
  }
  if (/(bourse|cac 40|inflation|economie|marche|banque|euro|dollar|budget)/.test(combined)) {
    subjectHints.push("financial newsroom scene, markets, charts, business district, economic context");
  }
  if (/(hopital|medecine|vaccin|laboratoire|recherche|sante)/.test(combined)) {
    subjectHints.push("medical research setting, hospital context, laboratory scene, health reporting");
  }

  return [
    `Editorial image for a premium French media, subject: "${titleCtx}"`,
    categoryCtx,
    styleCtx,
    subjectHints.join(", "),
    "16:9 ratio, no text, no logo, no unrelated lifestyle scene, no generic globe, no abstract illustration, no sensationalist imagery",
    "high credibility journalistic aesthetic, subtle and elegant",
  ]
    .filter(Boolean)
    .join(", ");
}

export function generateAltText(articleTitle: string, category?: string): string {
  const cat = category ? `${category} - ` : "";
  return `${cat}Illustration editoriale : ${articleTitle}`.slice(0, 200);
}

export const OPENROUTER_IMAGE_MODELS = [
  "black-forest-labs/flux-schnell:free",
  "black-forest-labs/flux-schnell",
  "black-forest-labs/flux-1.1-pro",
] as const;

export async function generateImageFromPrompt(
  prompt: string,
  options: ImageGenerationOptions = {},
): Promise<ImageGenerationResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return {
      success: false,
      error: "Missing OPENROUTER_API_KEY in .env.local",
      fallback: true,
    };
  }

  const { ratio = "16:9", style = "media-premium" } = options;
  const { width, height } = getRatioDimensions(ratio);
  const model = process.env.OPENROUTER_IMAGE_MODEL ?? OPENROUTER_IMAGE_MODELS[0];

  try {
    const response = await fetch("https://openrouter.ai/api/v1/images/generations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.OPENROUTER_SITE_URL ?? "https://bobo-news.com",
        "X-Title": process.env.OPENROUTER_APP_NAME ?? "BoboNews",
      },
      body: JSON.stringify({
        model,
        prompt,
        n: 1,
        size: `${width}x${height}`,
        response_format: "url",
      }),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      const msg = body?.error?.message ?? `HTTP ${response.status}`;

      if (response.status === 402 || msg.toLowerCase().includes("credit") || msg.toLowerCase().includes("free")) {
        return {
          success: false,
          error: "Aucun modele image gratuit disponible actuellement. Vous pouvez utiliser un provider alternatif ou importer une image manuellement.",
          fallback: true,
        };
      }

      return { success: false, error: msg, fallback: false };
    }

    const data = (await response.json()) as { data?: { url?: string; b64_json?: string }[] };
    const first = data?.data?.[0];

    if (!first?.url && !first?.b64_json) {
      return { success: false, error: "Aucune image retournee par l'API", fallback: false };
    }

    const imageUrl = first.url ?? `data:image/webp;base64,${first.b64_json}`;

    return {
      success: true,
      image: {
        url: imageUrl,
        prompt,
        style,
        altText: "",
        model,
        generatedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Erreur reseau lors de la generation",
      fallback: false,
    };
  }
}

export async function saveGeneratedImage(imageUrl: string): Promise<string> {
  return imageUrl;
}

export function attachImageToArticle(
  article: { image?: string },
  imageUrl: string,
): { image: string } {
  return { ...article, image: imageUrl };
}
