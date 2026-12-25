import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export const dynamic = "force-dynamic";

const ACTIONS = new Set(["run", "approve-facts", "regenerate", "rollback", "lock", "unlock"]);

/** Supervision des illustrations générées : budget, contrôle qualité, audit, articles isolés. */
export async function GET() {
  const result = await callWorker("/admin/illustrations", { cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : 502, headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as { action?: unknown; articleId?: unknown };
  if (typeof body.action !== "string" || !ACTIONS.has(body.action)) return NextResponse.json({ ok: false, error: "Action inconnue" }, { status: 400 });
  const result = await callWorker(`/admin/illustrations/${body.action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ articleId: Number(body.articleId) || undefined }), cache: "no-store" });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.ok ? 200 : result.status >= 400 && result.status < 500 ? result.status : 502 });
}
