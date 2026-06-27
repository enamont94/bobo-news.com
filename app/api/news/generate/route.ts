import { NextResponse } from "next/server";
import { generateDailyArticles } from "@/lib/news-engine";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const limit = typeof body.limit === "number" ? Math.max(1, Math.min(body.limit, 5)) : 3;

  const result = await generateDailyArticles({ limit });

  return NextResponse.json({
    status: "ok",
    generatedAt: new Date().toISOString(),
    rules: {
      verifiedSourcesRequired: 2,
      noInventedFacts: true,
      strictJson: true,
      aiImageGeneration: "optional_paid_feature",
    },
    result,
  });
}
