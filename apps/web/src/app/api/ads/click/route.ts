import { NextResponse } from "next/server";
import { forwardAdClick, getPublicAdSlot } from "@/services/ads.service";
import type { AdSlotName } from "@/lib/types";

const validSlotIds: AdSlotName[] = [
  "homepage_top",
  "homepage_middle",
  "homepage_sidebar",
  "category_sidebar",
  "article_top",
  "article_middle",
  "article_bottom",
];

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slotId = url.searchParams.get("slotId");

  if (!isValidSlotId(slotId)) {
    return NextResponse.redirect(new URL("/", request.url), 302);
  }

  try {
    const slot = await getPublicAdSlot(slotId);
    const configuredTarget = slot.targetUrl ?? slot.linkUrl;

    if (!slot.active || !configuredTarget) {
      return NextResponse.redirect(new URL("/", request.url), 302);
    }

    const targetUrl = new URL(configuredTarget);
    if (targetUrl.protocol !== "https:") {
      throw new Error("target invalide");
    }
    const payload = {
      slotId,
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
    return NextResponse.redirect(new URL("/", request.url), 302);
  }
}

function isValidSlotId(value: string | null): value is AdSlotName {
  return Boolean(value && validSlotIds.includes(value as AdSlotName));
}
