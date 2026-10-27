import { NextResponse } from "next/server";
import { callWorkerAdmin } from "@/lib/worker-admin";
import type { InsightReport } from "@/services/insights.service";

export const maxDuration = 120;

/** Lance une nouvelle analyse IA des indicateurs (recommandations en attente de décision). */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { days?: number };
  const days = [7, 30, 90].includes(Number(body.days)) ? Number(body.days) : 30;
  const result = await callWorkerAdmin<{ report?: InsightReport }>("/admin/insights/generate", { method: "POST", body: JSON.stringify({ days }) }, 115_000);
  return NextResponse.json(result.data, { status: result.status });
}
