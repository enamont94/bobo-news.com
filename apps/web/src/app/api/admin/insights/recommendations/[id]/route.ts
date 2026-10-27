import { NextResponse } from "next/server";
import { applyRecommendation, dismissRecommendation } from "@/services/insights.service";

export const maxDuration = 120;

/** Décision sur une recommandation : « apply » (Oui), « dismiss » (Non) ou « done » (conseil fait à la main). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { decision?: string };
  const result = body.decision === "apply"
    ? await applyRecommendation(id)
    : body.decision === "dismiss" || body.decision === "done"
      ? await dismissRecommendation(id, body.decision === "dismiss" ? "dismissed" : "done")
      : { ok: false, status: 400, error: "Décision inconnue.", recommendation: undefined };
  return NextResponse.json({ ok: result.ok, error: result.error, recommendation: result.recommendation }, { status: result.status });
}
