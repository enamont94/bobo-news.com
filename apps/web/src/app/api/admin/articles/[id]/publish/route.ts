import { NextResponse } from "next/server";
import { publishAdminArticle } from "@/lib/admin-articles-api";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const article = await publishAdminArticle(id);
    return NextResponse.json({ ok: true, article });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Publication refusée par le contrôle éditorial." }, { status: 400 });
  }
}
