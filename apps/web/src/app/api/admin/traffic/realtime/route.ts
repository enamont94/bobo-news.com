import { NextResponse } from "next/server";
import { getRealtimeAnalytics } from "@/services/ads.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const realtime = await getRealtimeAnalytics();

  if (!realtime) {
    return NextResponse.json({ ok: false, error: "Données temps réel indisponibles (ADMIN_SECRET ou Worker)." }, { status: 502 });
  }

  return NextResponse.json(realtime, { headers: { "cache-control": "no-store" } });
}
