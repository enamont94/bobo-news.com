import { NextResponse } from "next/server";
import { getAnalyticsSummary } from "@/services/ads.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const range = searchParams.get("range") ?? "7d";

  try {
    const summary = await getAnalyticsSummary(range);
    if (!summary) {
      return NextResponse.json({ ok: false, error: "Failed to fetch summary" }, { status: 500 });
    }
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
