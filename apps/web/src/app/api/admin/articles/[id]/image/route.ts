import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

type ImageInput = {
  url?: unknown;
  alt?: unknown;
  credit?: unknown;
  source?: unknown;
  sourceUrl?: unknown;
  license?: unknown;
  rightsConfirmed?: unknown;
  isArchive?: unknown;
};

function validHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null) as ImageInput | null;
  if (!body || !validHttpUrl(body.url) || !validHttpUrl(body.sourceUrl) ||
      typeof body.alt !== "string" || body.alt.trim().length < 12 ||
      typeof body.credit !== "string" || !body.credit.trim() ||
      typeof body.license !== "string" || !body.license.trim() ||
      typeof body.source !== "string" || !body.source.trim() || body.rightsConfirmed !== true) {
    return NextResponse.json({ error: "Renseignez une URL image, sa source vérifiable, un texte alternatif, le crédit, la licence et confirmez les droits." }, { status: 400 });
  }

  const source = `${body.source.trim()} · ${body.sourceUrl.trim()}${body.isArchive ? " · Photo d’archive" : ""}`;
  const credit = `${body.credit.trim()} · ${body.license.trim()}`;
  const result = await callWorker(`/articles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({
      imageUrl: body.url.trim(),
      imageAlt: body.alt.trim(),
      imageCredit: credit,
      imageSource: source,
      imageKind: "specific",
    }),
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.message ?? "La mise à jour a échoué." }, { status: result.status || 502 });
  }
  return NextResponse.json({ ok: true, url: body.url, alt: body.alt, credit, source });
}
