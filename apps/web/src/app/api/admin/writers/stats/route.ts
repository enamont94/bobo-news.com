import { NextResponse } from "next/server";
import { getWriterStats } from "@/services/insights.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const days = Number(new URL(request.url).searchParams.get("days") ?? 30);
  const data = await getWriterStats([7, 30, 90].includes(days) ? days : 30);
  return NextResponse.json({ ok: !data.error, ...data }, { status: data.error ? 502 : 200 });
}
