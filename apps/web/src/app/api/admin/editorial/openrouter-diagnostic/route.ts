import { NextResponse } from "next/server";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

// Le diagnostic doit tester OpenRouter DEPUIS le Worker Cloudflare (la ou vivent
// la cle et la generation), pas depuis l'environnement Next.js/Vercel.
async function runWorkerDiagnostic() {
  if (!process.env.ADMIN_SECRET) {
    return NextResponse.json({ ok: false, error: "ADMIN_SECRET absent sur le serveur." }, { status: 500 });
  }

  const baseUrl = (process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");

  try {
    const response = await fetch(`${baseUrl}/admin/editorial/openrouter-diagnostic`, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${process.env.ADMIN_SECRET}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });

    const data = await response.json().catch(() => null);

    if (!data) {
      return NextResponse.json(
        { ok: false, error: `Le Worker a retourne une reponse non JSON (HTTP ${response.status}).` },
        { status: 502 },
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json(
      {
        ok: false,
        error: isTimeout
          ? "Le diagnostic Worker a depasse 60 secondes (timeout)."
          : error instanceof Error
            ? error.message
            : "Erreur inconnue",
      },
      { status: 502 },
    );
  }
}

export async function GET() {
  return runWorkerDiagnostic();
}

export async function POST() {
  return runWorkerDiagnostic();
}
