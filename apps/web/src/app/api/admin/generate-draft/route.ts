import { NextResponse } from "next/server";
import { generateEditorialDraft } from "@/services/editorial-admin.service";

export async function POST(request: Request) {
  if (!process.env.ADMIN_SECRET) {
    return NextResponse.json(
      {
        ok: false,
        error: "ADMIN_SECRET absent sur le serveur.",
      },
      { status: 500 },
    );
  }

  const body = await readJson(request);
  const category = typeof body?.category === "string" ? body.category : "";
  const limit = typeof body?.limit === "number" ? body.limit : Number(body?.limit ?? 1);

  if (!category) {
    return NextResponse.json({ ok: false, error: "Categorie manquante." }, { status: 400 });
  }

  const result = await generateEditorialDraft({ category, limit });

  return NextResponse.json(
    result.ok
      ? result
      : {
          ok: false,
          error: result.message,
        },
    { status: result.ok ? 200 : 400 },
  );
}

async function readJson(request: Request) {
  try {
    return (await request.json()) as { category?: string; limit?: number | string } | undefined;
  } catch {
    return undefined;
  }
}
