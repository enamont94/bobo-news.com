import { NextResponse } from "next/server";
import { refreshPodcastPages } from "@/lib/podcast-admin";
import { callPodcastAdmin, getAdminPodcastEpisodes, type AdminPodcastEpisode } from "@/services/podcast-episodes.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await getAdminPodcastEpisodes();
  return NextResponse.json({ ok: !result.error, ...result }, { status: result.error ? 502 : 200 });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  const result = await callPodcastAdmin<{ episode?: AdminPodcastEpisode }>("/admin/podcast-episodes", { method: "POST", body: JSON.stringify(body) });
  if (result.ok) refreshPodcastPages(result.data.episode?.slug);
  return NextResponse.json(result.data, { status: result.status });
}
