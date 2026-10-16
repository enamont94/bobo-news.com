import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";
import { getWriterSession } from "@/lib/server/writer-auth";

/** Relaie un appel du rédacteur connecté vers le Worker, en y ajoutant son identité vérifiée. */
export async function writerProxy(path: string, init: { method?: string; body?: Record<string, unknown>; query?: boolean } = {}) {
  const session = await getWriterSession();
  if (!session) return NextResponse.json({ ok: false, error: "Session expirée, reconnectez-vous." }, { status: 401 });
  const separator = path.includes("?") ? "&" : "?";
  const target = init.query || !init.body ? `${path}${separator}writerId=${encodeURIComponent(session.id)}` : path;
  const result = await callWorker(target, {
    method: init.method ?? "GET",
    body: init.body ? JSON.stringify({ ...init.body, writerId: session.id }) : undefined,
  });
  return NextResponse.json(result.data ?? { ok: false, error: result.message }, { status: result.status || 502, headers: { "cache-control": "no-store" } });
}
