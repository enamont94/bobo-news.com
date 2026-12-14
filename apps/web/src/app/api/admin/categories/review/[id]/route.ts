import { NextResponse } from "next/server";
import { callWorkerAdmin } from "@/lib/worker-admin";

/** Validation humaine d'une classification à faible confiance. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await callWorkerAdmin(`/admin/categories/review/${encodeURIComponent(id)}`, { method: "POST", body: await request.text() });
  return NextResponse.json(result.data, { status: result.status });
}
