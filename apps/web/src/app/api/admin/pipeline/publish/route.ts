import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function POST() {
  const result = await callWorker("/publish", { method: "POST" });

  if (!result.ok) {
    return NextResponse.json({
      ok: false,
      step: "publish",
      status: result.status,
      error: result.error ?? "WORKER_REQUEST_FAILED",
      message: result.message ?? "La publication des articles a échoué.",
    }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    step: "publish",
    status: result.status,
    data: result.data ?? {},
  });
}
