import { NextRequest, NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export const dynamic = "force-dynamic";

/** Tableau de bord de la refonte photographique du catalogue (lecture seule). */
export async function GET(request: NextRequest) {
  const refresh = request.nextUrl.searchParams.get("refresh") === "1" ? "?refresh=1" : "";
  const result = await callWorker(`/admin/images/retrofit${refresh}`, { cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : 502, headers: { "cache-control": "no-store" } });
}

/** Relance immédiate d'un lot (les lots suivants s'enchaînent automatiquement). */
export async function POST() {
  const result = await callWorker("/admin/images/retrofit/run", { method: "POST", cache: "no-store", body: JSON.stringify({ chain: true }) });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : 502 });
}
