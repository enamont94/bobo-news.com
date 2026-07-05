import { NextResponse } from "next/server";
import { forwardAnalyticsEvent } from "@/services/ads.service";

export async function POST(request: Request) {
  const body = await readJson(request);

  if (!body?.eventType) {
    return NextResponse.json({ ok: false, error: "eventType manquant." }, { status: 400 });
  }

  const result = await forwardAnalyticsEvent({
    ...body,
    country: request.headers.get("x-vercel-ip-country") ?? undefined,
    region: request.headers.get("x-vercel-ip-country-region") ?? undefined,
    city: request.headers.get("x-vercel-ip-city") ?? undefined,
  });

  if ("ok" in result && result.ok === false) {
    return NextResponse.json(result, { status: 502 });
  }

  return NextResponse.json(result ?? { ok: true, queued: true });
}

async function readJson(request: Request) {
  try {
    return (await request.json()) as { eventType?: string } | undefined;
  } catch {
    return undefined;
  }
}
