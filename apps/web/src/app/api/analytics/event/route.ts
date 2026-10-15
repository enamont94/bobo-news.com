import { NextResponse } from "next/server";
import { forwardAnalyticsEvent } from "@/services/ads.service";

const ALLOWED_EVENT_TYPES = new Set(["page_view", "heartbeat", "impression", "click", "consent"]);
const BOT_USER_AGENT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python-requests/i;

export async function POST(request: Request) {
  const body = await readJson(request);

  if (!body?.eventType || !ALLOWED_EVENT_TYPES.has(body.eventType)) {
    return NextResponse.json({ ok: false, error: "eventType manquant ou invalide." }, { status: 400 });
  }

  // Les robots gonflaient les compteurs : on les ignore silencieusement.
  if (BOT_USER_AGENT.test(request.headers.get("user-agent") ?? "")) {
    return NextResponse.json({ ok: true, ignored: "bot" });
  }

  const result = await forwardAnalyticsEvent({
    ...body,
    country: request.headers.get("x-vercel-ip-country") ?? undefined,
    region: request.headers.get("x-vercel-ip-country-region") ?? undefined,
    city: decodeHeader(request.headers.get("x-vercel-ip-city")),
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

// Vercel encode le nom de ville (ex. "Saint-%C3%89tienne").
function decodeHeader(value: string | null) {
  if (!value) return undefined;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
