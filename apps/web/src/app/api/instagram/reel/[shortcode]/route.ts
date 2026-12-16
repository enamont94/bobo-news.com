import { NextResponse } from "next/server";
import { fetchInstagramReelVideoUrl } from "@/services/instagram.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ shortcode: string }> },
) {
  const { shortcode } = await context.params;
  if (!/^[A-Za-z0-9_-]{6,24}$/.test(shortcode)) {
    return NextResponse.json({ error: "Identifiant de vidéo invalide." }, { status: 400 });
  }

  const videoUrl = await fetchInstagramReelVideoUrl(shortcode);
  if (!videoUrl) {
    return NextResponse.json({ videoUrl: null }, { status: 404 });
  }

  return NextResponse.json(
    { videoUrl },
    {
      headers: {
        "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
      },
    },
  );
}
