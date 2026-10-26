import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { articleSeoTag } from "@/services/article-seo.service";
import { callPodcastAdmin } from "@/services/podcast-episodes.service";

/** Titre, description et image de partage d'un article (vides : générés depuis le contenu). */
export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  const result = await callPodcastAdmin(`/admin/article-seo/${encodeURIComponent(slug)}`, { method: "PUT", body: JSON.stringify(body) });
  if (result.ok) {
    revalidateTag(articleSeoTag(slug), { expire: 0 });
    revalidatePath(`/articles/${slug}`);
  }
  return NextResponse.json(result.data, { status: result.status });
}
