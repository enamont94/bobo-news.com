import { NextResponse } from "next/server";
import { getWriterSession } from "@/lib/server/writer-auth";
import { createUploadToken } from "@/lib/writer-session";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

/** Autorise un envoi direct (navigateur → Worker) d'une photo ou d'une vidéo pour cet article. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getWriterSession();
  if (!session) return NextResponse.json({ ok: false, error: "Session expirée, reconnectez-vous." }, { status: 401 });
  // Espaces ou retour à la ligne parasites dans la variable d'environnement :
  // le Worker signe avec la valeur nettoyée, on fait de même.
  const secret = process.env.ADMIN_SECRET?.trim();
  if (!secret) return NextResponse.json({ ok: false, error: "Envoi de fichiers indisponible (configuration serveur)." }, { status: 503 });
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { kind?: string };
  const kind = body.kind === "video" ? "video" : "image";
  const token = await createUploadToken(session.id, id, kind, secret);
  const base = (process.env.BOBONEWS_API_URL ?? process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
  return NextResponse.json({ ok: true, uploadUrl: `${base}/writer-uploads?token=${encodeURIComponent(token)}` }, { headers: { "cache-control": "no-store" } });
}
