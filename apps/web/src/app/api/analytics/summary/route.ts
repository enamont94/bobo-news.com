import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const range = new URL(request.url).searchParams.get("range") ?? "7d";

  return NextResponse.json({
    ok: true,
    range,
    totals: {
      pageViews: 0,
      sessions: 0,
      consentedVisitors: 0,
      adImpressions: 0,
      adClicks: 0,
      ctr: 0,
    },
    topPages: [],
    topArticles: [],
    trafficSources: [],
    geo: [],
    devices: [],
    ads: [],
  });
}
