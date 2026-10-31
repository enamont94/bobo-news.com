import { NextResponse } from "next/server";
import { forwardAnalyticsEvent } from "@/services/ads.service";

const ALLOWED_EVENT_TYPES = new Set(["page_view", "heartbeat", "impression", "click", "consent", "share"]);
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

  // Visiteur sans cookie : identifiant ephemere calcule cote serveur (adresse
  // IP tronquee + navigateur + sel du jour), jamais stocke sur l'appareil et
  // impossible a relier d'un jour a l'autre. Il sert seulement au comptage.
  const payload = body as Record<string, unknown>;
  if (!payload.sessionId) {
    const anonymous = await anonymousVisitorId(request);
    payload.sessionId = anonymous;
    payload.visitorId = anonymous;
  }

  const result = await forwardAnalyticsEvent({
    ...payload,
    country: request.headers.get("x-vercel-ip-country") ?? undefined,
    region: request.headers.get("x-vercel-ip-country-region") ?? undefined,
    city: decodeHeader(request.headers.get("x-vercel-ip-city")),
  });

  if ("ok" in result && result.ok === false) {
    return NextResponse.json(result, { status: 502 });
  }

  return NextResponse.json(result ?? { ok: true, queued: true });
}

async function anonymousVisitorId(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? "";
  // IPv4 tronquee au /24, IPv6 au /48 : l'adresse complete n'est jamais utilisee.
  const ip = forwarded.includes(":") ? forwarded.split(":").slice(0, 3).join(":") : forwarded.split(".").slice(0, 3).join(".");
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.ADMIN_SECRET ?? process.env.ADMIN_PASSWORD ?? "bobo-news";
  const data = new TextEncoder().encode(`${salt}|${day}|${ip}|${request.headers.get("user-agent") ?? ""}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return `anon_${[...new Uint8Array(digest)].slice(0, 10).map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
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
