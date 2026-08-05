import { NextResponse } from "next/server";
import { scrapeGoogleImages } from "@/lib/server/google-images-scraper";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.IMAGE_SCRAPER_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await request.json() as { query?: string; maxResults?: number };
    const query = String(body.query ?? "").trim();
    if (!query || query.length > 240) return NextResponse.json({ ok: false, error: "INVALID_QUERY" }, { status: 400 });
    const candidates = await scrapeGoogleImages(query, Math.min(Math.max(Number(body.maxResults ?? 12), 5), 15));
    return NextResponse.json({ ok: true, query, candidates });
  } catch (error) {
    console.error(JSON.stringify({ event: "google_images_scraper_failed", reason: error instanceof Error ? error.message : "unknown" }));
    return NextResponse.json({ ok: false, error: "SCRAPER_FAILED" }, { status: 502 });
  }
}
