import { NextResponse } from "next/server";
import { forcePublishAdminArticle } from "@/lib/admin-articles-api";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const reason = typeof body?.reason === "string" && body.reason.trim()
      ? body.reason.trim()
      : "Publication forcee depuis le back-office.";
    const article = await forcePublishAdminArticle(id, reason);
    return NextResponse.json({ ok: true, article });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 400 });
  }
}
