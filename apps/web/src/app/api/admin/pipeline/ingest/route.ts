import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function POST() {
  const result = await callWorker("/ingest", { method: "POST" });

  if (!result.ok) {
    return NextResponse.json({
      ok: false,
      step: "ingest",
      status: result.status,
      error: result.error ?? "WORKER_REQUEST_FAILED",
      message: result.message ?? "La collecte RSS a échoué.",
    }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    step: "ingest",
    status: result.status,
    data: result.data ?? {},
  });
}
