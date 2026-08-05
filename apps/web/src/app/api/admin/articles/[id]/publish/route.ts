import { NextResponse } from "next/server";
import { getAdminArticleFromWorker, publishAdminArticle, updateAdminArticle } from "@/lib/admin-articles-api";
import { ensureArticleImage } from "@/lib/server/google-images-scraper";
import { getLocalEditorialImage } from "@/lib/article-image-resolver";
import type { CategorySlug } from "@/lib/types";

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
      const category = String(data?.category ?? "france") as CategorySlug;
      const tags = Array.isArray(data?.tags) ? data.tags.map(String) : [];
      const image = await ensureArticleImage({ id, slug, title, category, tags, excerpt: String(data?.excerpt ?? "") });
      const fallback = image.path ? undefined : getLocalEditorialImage({ id, slug, title, category, tags, sourceName: String(data?.source_name ?? ""), excerpt: String(data?.excerpt ?? "") });
      const imageUrl = image.path || fallback?.imageUrl;
      if (imageUrl) await updateAdminArticle(id, { title, slug, excerpt: String(data?.excerpt ?? ""), content: String(data?.content ?? ""), category, status: "draft", imageUrl, imageAlt: image.path ? title : fallback?.alt, imageKind: image.path ? "specific" : "fallback", imageSource: image.path ? "google-images-playwright" : "local-placeholder" });
    }
    const article = await publishAdminArticle(id);
    return NextResponse.json({ ok: true, article });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 400 });
  }
}
