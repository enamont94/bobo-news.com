import { NextResponse } from "next/server";
import { forwardAdClick } from "@/services/ads.service";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const target = url.searchParams.get("target");

  if (!target) {
    return NextResponse.json({ ok: false, error: "target manquant." }, { status: 400 });
  }

  try {
    const targetUrl = new URL(target);
    if (targetUrl.protocol !== "https:") {
      throw new Error("target invalide");
    }
    const payload = {
      slotId: url.searchParams.get("slotId") ?? "unknown",
      pagePath: url.searchParams.get("pagePath") ?? undefined,
      articleSlug: url.searchParams.get("articleSlug") ?? undefined,
      targetUrl: targetUrl.toString(),
      country: request.headers.get("x-vercel-ip-country") ?? undefined,
      region: request.headers.get("x-vercel-ip-country-region") ?? undefined,
      city: request.headers.get("x-vercel-ip-city") ?? undefined,
    };

    try {
      await forwardAdClick(payload);
    } catch {
      // Fall through to redirect even if analytics logging fails.
    }

    return NextResponse.redirect(targetUrl, 302);
  } catch {
    return NextResponse.json({ ok: false, error: "target invalide." }, { status: 400 });
  }
}
