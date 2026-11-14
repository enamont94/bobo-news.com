import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export const dynamic = "force-dynamic";

/** Incidents ouverts, journal et battement de cœur du superviseur. */
export async function GET() {
  const result = await callWorker("/admin/supervisor", { cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : 502, headers: { "cache-control": "no-store" } });
}

/** Lance un passage du superviseur immédiatement. */
export async function POST() {
  const result = await callWorker("/admin/supervisor/run", { method: "POST", cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : 502 });
}
