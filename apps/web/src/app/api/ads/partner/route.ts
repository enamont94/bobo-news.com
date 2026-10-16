import { NextResponse } from "next/server";
import { forwardAnalyticsEvent } from "@/services/ads.service";
import { PARTNERS, partnerTargetUrl, type PartnerId } from "@/lib/partners";

const BOT_USER_AGENT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python-requests/i;

/**
 * Clic sur une création partenaire : le clic est compté (anonymement, sans
 * cookie) puis le lecteur est redirigé vers le site du partenaire.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const partner = url.searchParams.get("partner") as PartnerId | null;
  if (!partner || !(partner in PARTNERS)) return NextResponse.redirect(new URL("/", request.url), 302);

  const placement = (url.searchParams.get("placement") ?? "inconnu").replace(/[^a-z0-9_-]/gi, "").slice(0, 60) || "inconnu";
  const target = partnerTargetUrl(partner, placement);

  if (!BOT_USER_AGENT.test(request.headers.get("user-agent") ?? "")) {
    try {
      await forwardAnalyticsEvent({
        eventType: "click",
        slotId: `${partner}:${placement}`,
        pagePath: (url.searchParams.get("pagePath") ?? refererPath(request))?.slice(0, 200) ?? undefined,
        articleSlug: url.searchParams.get("articleSlug")?.slice(0, 120) ?? undefined,
        targetUrl: target,
        sessionId: await anonymousId(request),
        visitorId: await anonymousId(request),
        country: request.headers.get("x-vercel-ip-country") ?? undefined,
      });
    } catch {
      // Le lecteur est redirigé même si le comptage échoue.
    }
  }

  return NextResponse.redirect(target, 302);
}

async function anonymousId(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ip = forwarded.includes(":") ? forwarded.split(":").slice(0, 3).join(":") : forwarded.split(".").slice(0, 3).join(".");
  const salt = process.env.ADMIN_SECRET ?? process.env.ADMIN_PASSWORD ?? "bobo-news";
  const data = new TextEncoder().encode(`${salt}|${new Date().toISOString().slice(0, 10)}|${ip}|${request.headers.get("user-agent") ?? ""}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return `anon_${[...new Uint8Array(digest)].slice(0, 10).map((byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

function refererPath(request: Request) {
  try {
    const referer = request.headers.get("referer");
    return referer ? new URL(referer).pathname : undefined;
  } catch {
    return undefined;
  }
}
