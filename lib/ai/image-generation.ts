/**
 * BoboNews — Image Generation via OpenRouter
 * Abstraction propre pour la génération d'images éditoriales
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

/* ── Style → prompt suffix mapping ─────────────────────────────────────── */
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
    "financial editorial photography, stock market, economic charts, professional corporate environment, cool tones, Bloomberg/Reuters style, polished",
  geopolitique:
    "geopolitical editorial photography, world map, diplomatic setting, international relations, serious tone, Reuters/AFP style, documentary quality",
  sport:
    "sports photography, dynamic action shot, motion blur, stadium atmosphere, dramatic lighting, L'Equipe editorial style, high energy",
  culture:
    "cultural editorial photography, artistic, museum quality, creative atmosphere, warm tones, cultural magazine aesthetic, sophisticated and nuanced",
};

/* ── Category → contextual keywords ────────────────────────────────────── */
const CATEGORY_CONTEXT: Record<string, string> = {
  France:        "French environment, Parisian architecture, French society, domestic news",
  International: "global context, world affairs, international setting, diplomacy, geopolitics",
  Business:      "business district, financial market, stock exchange, executives, corporate strategy",
  Tech:          "technology, digital innovation, modern workspace, artificial intelligence, startup",
  Crypto:        "bitcoin, blockchain network, digital finance, crypto trading, secure infrastructure",
  Sport:         "sports arena, athletic competition, dynamic movement, championship",
  Politique:     "political setting, parliament, governance, formal environment, election",
  Science:       "laboratory, scientific research, discovery, innovation, healthcare, medical",
  Santé:         "hospital, medical research, MRI scanner, healthcare workers, clinical setting",
  Immobilier:    "real estate, modern architecture, residential buildings, city housing, property market",
  Culture:       "cultural venue, museum, arts, creative expression, cinema, music",
};

/* ── Image dimensions per ratio ─────────────────────────────────────────── */
export function getRatioDimensions(ratio: ImageRatio): { width: number; height: number } {
  switch (ratio) {
    case "16:9":  return { width: 1344, height: 768 };
    case "4:5":   return { width: 1024, height: 1280 };
    case "1:1":   return { width: 1024, height: 1024 };
  }
}

/* ── 1. generateImagePrompt ─────────────────────────────────────────────── */
export function generateImagePrompt(
  articleTitle: string,
  options: ImageGenerationOptions = {}
): string {
  const { style = "media-premium", category } = options;

  const categoryCtx = category ? (CATEGORY_CONTEXT[category] ?? "") : "";
  const styleCtx = STYLE_PROMPTS[style];

  // Translate title to English context keywords (strip French-specific words)
  const titleCtx = articleTitle
    .replace(/[«»""]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);

  const parts = [
    `Editorial image for a premium French media, subject: "${titleCtx}"`,
    categoryCtx,
    styleCtx,
    "16:9 ratio, no text, no logo, no identifiable real person, no sensationalist imagery",
    "high credibility journalistic aesthetic, subtle and elegant",
  ].filter(Boolean);

  return parts.join(", ");
}

/* ── 2. generateAltText ─────────────────────────────────────────────────── */
export function generateAltText(articleTitle: string, category?: string): string {
  const cat = category ? `${category} — ` : "";
  return `${cat}Illustration éditoriale : ${articleTitle}`.slice(0, 200);
}

/* ── 3. OpenRouter image models (free tier first) ───────────────────────── */
export const OPENROUTER_IMAGE_MODELS = [
  "black-forest-labs/flux-schnell:free",
  "black-forest-labs/flux-schnell",
  "black-forest-labs/flux-1.1-pro",
] as const;

/* ── 4. generateImageFromPrompt ─────────────────────────────────────────── */
export async function generateImageFromPrompt(
  prompt: string,
  options: ImageGenerationOptions = {}
): Promise<ImageGenerationResult> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return {
      success: false,
      error: "Clé API OpenRouter manquante. Ajoutez OPENROUTER_API_KEY dans .env.local",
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
      const body = await response.json().catch(() => ({})) as { error?: { message?: string } };
      const msg = body?.error?.message ?? `HTTP ${response.status}`;

      if (response.status === 402 || msg.toLowerCase().includes("credit") || msg.toLowerCase().includes("free")) {
        return {
          success: false,
          error: "Aucun modèle image gratuit disponible actuellement. Vous pouvez utiliser un provider alternatif ou importer une image manuellement.",
          fallback: true,
        };
      }

      return { success: false, error: msg, fallback: false };
    }

    const data = await response.json() as { data?: { url?: string; b64_json?: string }[] };
    const first = data?.data?.[0];

    if (!first?.url && !first?.b64_json) {
      return { success: false, error: "Aucune image retournée par l'API", fallback: false };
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
      error: err instanceof Error ? err.message : "Erreur réseau lors de la génération",
      fallback: false,
    };
  }
}

/* ── 5. saveGeneratedImage (local reference) ─────────────────────────────── */
export async function saveGeneratedImage(imageUrl: string): Promise<string> {
  // In production, upload to Cloudflare R2 or similar.
  // For now, return the URL as-is (OpenRouter URLs are time-limited).
  return imageUrl;
}

/* ── 6. attachImageToArticle (in-memory helper) ─────────────────────────── */
export function attachImageToArticle(
  article: { image?: string },
  imageUrl: string
): { image: string } {
  return { ...article, image: imageUrl };
}
