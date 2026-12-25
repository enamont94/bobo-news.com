import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export const dynamic = "force-dynamic";

/** Publication d'un lot de brouillons en attente : suivi, lancement, arrêt. */
export async function GET() {
  const result = await callWorker("/admin/editorial/backlog", { cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : 502, headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as { action?: unknown; limit?: unknown; budgetUsd?: unknown };
  if (body.action !== "start" && body.action !== "stop") return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
  const result = await callWorker(`/admin/editorial/backlog/${body.action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ days: 7, limit: Number(body.limit) || undefined, budgetUsd: Number(body.budgetUsd) || undefined }), cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : result.status >= 400 && result.status < 500 ? result.status : 502 });
}
