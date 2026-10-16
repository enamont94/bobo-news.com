import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export const dynamic = "force-dynamic";

/** Suivi du remplacement des photos (vraie photo au plus près du sujet). */
export async function GET() {
  const result = await callWorker("/admin/images/photo-strategy", { cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : 502, headers: { "cache-control": "no-store" } });
}

/** Lance immédiatement un lot de remplacement. */
export async function POST() {
  const result = await callWorker("/admin/images/photo-strategy/run", { method: "POST", cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : 502 });
}
