import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export const dynamic = "force-dynamic";

/** Entonnoir éditorial (succès métier) et état technique des agents. */
export async function GET() {
  const result = await callWorker("/admin/pipeline/funnel", { cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : 502, headers: { "cache-control": "no-store" } });
}
