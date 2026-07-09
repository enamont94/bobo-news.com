import { NextResponse } from "next/server";
import { recalculateAdminArticle } from "@/lib/admin-articles-api";

type Params = { params: Promise<{ id: string }> };

export async function POST(_: Request, { params }: Params) {
  try {
    const { id } = await params;
    const result = await recalculateAdminArticle(id);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 400 });
  }
}
