import { NextResponse } from "next/server";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

/**
 * Formulaire « Annoncer sur Bobo News » : transmis au Worker, qui enregistre la
 * demande et l'envoie par e-mail à bobonews.gestion@gmail.com.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, error: "Formulaire invalide." }, { status: 400 });

  try {
    const response = await fetch(`${getApiBaseUrl()}/contact/advertise`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "x-forwarded-for": request.headers.get("x-forwarded-for") ?? "",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const payload = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!response.ok || !payload?.ok) {
      return NextResponse.json({ ok: false, error: payload?.error ?? "Envoi impossible pour le moment. Réessayez dans un instant." }, { status: response.status >= 400 ? response.status : 502 });
    }
    return NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false, error: "Envoi impossible pour le moment. Réessayez dans un instant." }, { status: 504 });
  }
}

function getApiBaseUrl() {
  return (process.env.BOBONEWS_API_URL ?? process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}
