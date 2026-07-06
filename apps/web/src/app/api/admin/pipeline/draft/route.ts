import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function POST() {
  const result = await callWorker("/draft", { method: "POST" });

  if (!result.ok) {
    return NextResponse.json({
      ok: false,
      step: "draft",
      status: result.status,
      error: result.error ?? "WORKER_REQUEST_FAILED",
      message: result.message ?? "La génération des brouillons a échoué.",
    }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    step: "draft",
    status: result.status,
    data: result.data ?? {},
  });
}
