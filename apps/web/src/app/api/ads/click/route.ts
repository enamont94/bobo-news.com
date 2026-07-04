import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const target = url.searchParams.get("target");

  if (!target) {
    return NextResponse.json({ ok: false, error: "target manquant." }, { status: 400 });
  }

  try {
    const targetUrl = new URL(target);
    if (targetUrl.protocol !== "https:") {
      throw new Error("target invalide");
    }

    return NextResponse.redirect(targetUrl, 302);
  } catch {
    return NextResponse.json({ ok: false, error: "target invalide." }, { status: 400 });
  }
}
