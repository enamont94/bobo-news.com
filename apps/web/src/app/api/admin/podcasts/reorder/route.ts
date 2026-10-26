import { NextResponse } from "next/server";
import { refreshPodcastPages } from "@/lib/podcast-admin";
import { callPodcastAdmin } from "@/services/podcast-episodes.service";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { ids?: unknown } | null;
  if (!Array.isArray(body?.ids)) return NextResponse.json({ ok: false, error: "Ordre manquant." }, { status: 400 });
  const result = await callPodcastAdmin("/admin/podcast-episodes/reorder", { method: "POST", body: JSON.stringify({ ids: body.ids }) });
  if (result.ok) refreshPodcastPages();
  return NextResponse.json(result.data, { status: result.status });
}
