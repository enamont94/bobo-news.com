import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function GET() {
  const result = await callWorker("/writers");
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.status || 502 });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const result = await callWorker("/writers", { method: "POST", body: JSON.stringify(body) });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.status || 502 });
}
