import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function GET(request: Request) {
  const status = new URL(request.url).searchParams.get("status");
  const result = await callWorker(`/writer-submissions${status ? `?status=${encodeURIComponent(status)}` : ""}`);
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.status || 502, headers: { "cache-control": "no-store" } });
}
