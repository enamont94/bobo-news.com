import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function GET() {
  const result = await callWorker("/publish/status", { method: "GET" });

  if (!result.ok) {
    return NextResponse.json({
      ok: false,
      step: "status",
      status: result.status,
      error: result.error ?? "WORKER_REQUEST_FAILED",
      message: result.message ?? "La récupération du statut a échoué.",
    }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    step: "status",
    status: result.status,
    data: result.data ?? {},
  });
}
