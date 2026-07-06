import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function POST() {
  const result = await callWorker("/cluster", { method: "POST" });

  if (!result.ok) {
    return NextResponse.json({
      ok: false,
      step: "cluster",
      status: result.status,
      error: result.error ?? "WORKER_REQUEST_FAILED",
      message: result.message ?? "Le regroupement des sujets a échoué.",
    }, { status: result.status });
  }

  return NextResponse.json({
    ok: true,
    step: "cluster",
    status: result.status,
    data: result.data ?? {},
  });
}
