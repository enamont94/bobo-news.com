import { NextResponse } from "next/server";
import { callPipelineEndpoint } from "@/lib/pipeline-worker";

export async function GET() {
  if (!process.env.ADMIN_SECRET) {
    return NextResponse.json({ ok: false, error: "MISSING_SERVER_CONFIG", message: "Configuration serveur incomplete." }, { status: 500 });
  }

  try {
    const result = await callPipelineEndpoint("/publish/status");
    return NextResponse.json({ ...result, ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur inconnue";
    return NextResponse.json({ ok: false, error: "WORKER_ERROR", message }, { status: 502 });
  }
}
