import { NextResponse } from "next/server";
import { getAdminArticleFromWorker, publishAdminArticle, updateAdminArticle } from "@/lib/admin-articles-api";
import { ensureArticleImage } from "@/lib/server/google-images-scraper";

type Params = { params: Promise<{ id: string }> };

export async function POST(_: Request, { params }: Params) {
  try {
    const { id } = await params;
    const current = await getAdminArticleFromWorker(id);
    const data = (current.data ?? {}) as Record<string, unknown>;
    const currentImage = typeof data?.image_url === "string" ? data.image_url : typeof data?.imageUrl === "string" ? data.imageUrl : "";
    if (!currentImage.startsWith("/media/")) {
      const title = String(data?.title ?? "");
      const slug = String(data?.slug ?? id);
      const category = String(data?.category ?? "france");
      const tags = Array.isArray(data?.tags) ? data.tags.map(String) : [];
      const image = await ensureArticleImage({ id, slug, title, category, tags, excerpt: String(data?.excerpt ?? "") });
      if (!image.path) throw new Error("GOOGLE_IMAGE_REQUIRED_BEFORE_PUBLICATION");
      await updateAdminArticle(id, { title, slug, excerpt: String(data?.excerpt ?? ""), content: String(data?.content ?? ""), category, status: "draft", imageUrl: image.path, imageAlt: title, imageKind: "specific", imageSource: "google-images-playwright" });
    }
    const article = await publishAdminArticle(id);
    return NextResponse.json({ ok: true, article });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 400 });
  }
}
