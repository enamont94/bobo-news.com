import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await readJson(request);

  if (!body?.eventType) {
    return NextResponse.json({ ok: false, error: "eventType manquant." }, { status: 400 });
  }

  return NextResponse.json({ ok: true, queued: true });
}

async function readJson(request: Request) {
  try {
    return (await request.json()) as { eventType?: string } | undefined;
  } catch {
    return undefined;
  }
}
