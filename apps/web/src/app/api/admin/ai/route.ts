import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

/** État du moteur IA gratuit (Workers AI) : consommation du jour et des 7 derniers jours. */
export async function GET() {
  const result = await callWorker("/admin/ai/status", { cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.status || 502, headers: { "cache-control": "no-store" } });
}

/** Appel réel court sur chaque niveau : rédaction, relecture, assistant. */
export async function POST() {
  const result = await callWorker("/admin/ai/test", { method: "POST", cache: "no-store", signal: AbortSignal.timeout(130_000) });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.status || 502 });
}
