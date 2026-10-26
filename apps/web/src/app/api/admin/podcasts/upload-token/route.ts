import { NextResponse } from "next/server";
import { createPodcastUploadToken } from "@/lib/podcast-admin";
import { getApiBaseUrl } from "@/services/podcast-episodes.service";

/** Autorise un envoi direct (audio ou image) du navigateur vers le stockage du Worker, pendant 15 minutes. */
export async function POST(request: Request) {
  const secret = process.env.ADMIN_SECRET?.trim();
  if (!secret) return NextResponse.json({ ok: false, error: "ADMIN_SECRET absent sur le serveur." }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { kind?: unknown } | null;
  const kind = body?.kind === "image" ? "image" : body?.kind === "audio" ? "audio" : null;
  if (!kind) return NextResponse.json({ ok: false, error: "Type d'envoi inconnu." }, { status: 400 });
  const token = await createPodcastUploadToken(secret, kind);
  return NextResponse.json({ ok: true, uploadUrl: `${getApiBaseUrl()}/podcast-uploads?token=${encodeURIComponent(token)}` }, { headers: { "cache-control": "no-store" } });
}
