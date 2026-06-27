import { type NextRequest, NextResponse } from "next/server";
import {
  generateImageFromPrompt,
  generateImagePrompt,
  generateAltText,
  type ImageStyle,
  type ImageRatio,
} from "@/lib/ai/image-generation";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as {
      prompt?: string;
      articleTitle?: string;
      style?: ImageStyle;
      ratio?: ImageRatio;
      category?: string;
    };

    const { articleTitle, style = "media-premium", ratio = "16:9", category } = body;

    // Use provided prompt or auto-generate from title
    const prompt = body.prompt?.trim()
      || (articleTitle ? generateImagePrompt(articleTitle, { style, category }) : null);

    if (!prompt) {
      return NextResponse.json(
        { success: false, error: "Prompt ou titre d'article requis" },
        { status: 400 }
      );
    }

    const result = await generateImageFromPrompt(prompt, { style, ratio, category });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error, fallback: result.fallback },
        { status: result.fallback ? 503 : 500 }
      );
    }

    // Enrich with alt text
    const altText = articleTitle
      ? generateAltText(articleTitle, category)
      : `Illustration éditoriale — ${style}`;

    return NextResponse.json({
      success: true,
      image: { ...result.image, altText },
      prompt,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Erreur interne du serveur" },
      { status: 500 }
    );
  }
}
