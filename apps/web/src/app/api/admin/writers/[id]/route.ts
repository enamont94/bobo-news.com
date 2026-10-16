import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const result = await callWorker(`/writers/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.status || 502 });
}
