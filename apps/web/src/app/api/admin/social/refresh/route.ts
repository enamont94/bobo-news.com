import { NextResponse } from "next/server";
import { callWorkerAdmin } from "@/lib/worker-admin";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const result = await callWorkerAdmin("/admin/social/refresh", { method: "POST", body: JSON.stringify(body ?? {}) }, 55_000);
  return NextResponse.json(result.data, { status: result.status });
}
