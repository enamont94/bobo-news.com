import { NextResponse } from "next/server";
import { refreshPodcastPages } from "@/lib/podcast-admin";
import { callPodcastAdmin, type AdminPodcastEpisode } from "@/services/podcast-episodes.service";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  const result = await callPodcastAdmin<{ episode?: AdminPodcastEpisode; previousSlug?: string }>(`/admin/podcast-episodes/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body) });
  if (result.ok) refreshPodcastPages(result.data.episode?.slug, result.data.previousSlug);
  return NextResponse.json(result.data, { status: result.status });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await callPodcastAdmin<{ slug?: string }>(`/admin/podcast-episodes/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (result.ok) refreshPodcastPages(result.data.slug);
  return NextResponse.json(result.data, { status: result.status });
}
