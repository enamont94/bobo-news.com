import { NextResponse } from "next/server";
import { publishAdminArticle } from "@/lib/admin-articles-api";

type Params = { params: Promise<{ id: string }> };

export async function POST(_: Request, { params }: Params) {
  try {
    const { id } = await params;
    // L'image vient du pipeline du Worker (illustration ou photo contrôlée) ; il refuse la
    // publication si elle manque. La publication ne cherche plus d'image à la volée.
    const article = await publishAdminArticle(id);
    return NextResponse.json({ ok: true, article });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Erreur inattendue." }, { status: 400 });
  }
}
