import { NextResponse } from "next/server";
import { articlesMock } from "@/data/articles.mock";

const DEFAULT_API_URL = "https://bobonews-automation.nessimrami123.workers.dev";

function getApiBaseUrl() {
  return (process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? process.env.VITE_BOBONEWS_API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

/**
 * Seed la table D1 `articles` à partir des articles mockés.
 * Appel serveur uniquement : ADMIN_SECRET n'est jamais exposé au client.
 * Idempotent : l'import déduplique par slug côté Worker.
 */
export async function POST() {
  const secret = process.env.ADMIN_SECRET;

  if (!secret) {
    return NextResponse.json({ ok: false, error: "ADMIN_SECRET absent sur le serveur." }, { status: 500 });
  }

  try {
    const response = await fetch(`${getApiBaseUrl()}/articles/import`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify({ articles: articlesMock }),
    });

    const payload = await response.json().catch(() => undefined);

    if (!response.ok) {
      return NextResponse.json(
        { ok: false, error: "Import Worker en échec.", status: response.status, payload },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true, ...payload });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." },
      { status: 500 },
    );
  }
}
