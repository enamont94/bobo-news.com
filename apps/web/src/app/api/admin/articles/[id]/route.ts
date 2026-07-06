import { NextResponse } from "next/server";
import { buildArticlePayload, getAdminArticleFromWorker, updateAdminArticle } from "@/lib/admin-articles-api";

type Params = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Params) {
  try {
    const { id } = await params;
    const article = await getAdminArticleFromWorker(id);
    return NextResponse.json({ ok: true, article });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const payload = buildArticlePayload(await request.formData());
    const result = await updateAdminArticle(id, payload);
    return NextResponse.json({ ok: true, article: result });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 400 });
  }
}
