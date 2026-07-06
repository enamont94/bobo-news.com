import { NextResponse } from "next/server";
import { buildArticlePayload, createAdminArticle, getAdminArticlesFromWorker } from "@/lib/admin-articles-api";

export async function GET() {
  try {
    const articles = await getAdminArticlesFromWorker();
    return NextResponse.json({ ok: true, articles });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = buildArticlePayload(await request.formData());
    const result = await createAdminArticle(payload);
    return NextResponse.json({ ok: true, article: result });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 400 });
  }
}
