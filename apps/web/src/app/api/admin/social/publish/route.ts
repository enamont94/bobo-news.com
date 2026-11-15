import { NextResponse } from "next/server";
import { callWorkerAdmin } from "@/lib/worker-admin";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  const result = await callWorkerAdmin("/admin/social/publish", { method: "POST", body: JSON.stringify(body) }, 55_000);
  return NextResponse.json(result.data, { status: result.status });
}
