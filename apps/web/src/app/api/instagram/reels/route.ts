import { NextResponse } from "next/server";
import { getInstagramFeed } from "@/services/instagram.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bypassCache = searchParams.get("refresh") === "1";
  const feed = await getInstagramFeed({ bypassCache });

  return NextResponse.json(
    {
      source: feed.source,
      fetchedAt: feed.fetchedAt,
      count: feed.posts.length,
      videos: feed.posts,
    },
    {
      headers: {
        "Cache-Control": bypassCache ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600",
      },
    },
  );
}
