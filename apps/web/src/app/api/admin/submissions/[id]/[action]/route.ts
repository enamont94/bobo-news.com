import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { callWorker } from "@/lib/server/worker-api";

const ACTIONS = new Set(["publish", "request-changes", "reject"]);

/** Décision du propriétaire sur un article de rédacteur : publier, demander des modifications ou refuser. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string; action: string }> }) {
  const { id, action } = await params;
  if (!ACTIONS.has(action)) return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
  const body = await request.json().catch(() => ({}));
  const result = await callWorker(`/writer-submissions/${encodeURIComponent(id)}/${action}`, { method: "POST", body: JSON.stringify(body) });
  if (result.ok && action === "publish") {
    revalidatePath("/");
    revalidatePath("/actualites");
  }
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.status || 502 });
}
