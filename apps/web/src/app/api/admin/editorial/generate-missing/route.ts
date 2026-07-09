import { NextResponse } from "next/server";
import { generateMissingArticles } from "@/services/editorial-admin.service";

// La generation reelle de plusieurs articles peut durer plusieurs minutes :
// on etend la limite d'execution Vercel au maximum disponible.
export const maxDuration = 300;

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

  try {
    const body = await request.json().catch(() => ({}));
    const result = await generateMissingArticles({
      date: body?.date ?? "today",
      targetPerCategory: typeof body?.targetPerCategory === "number" ? body.targetPerCategory : 5,
      dryRun: body?.dryRun !== false,
      categories: Array.isArray(body?.categories) ? body.categories : undefined,
      forceGenerate: body?.forceGenerate !== false,
      forceImageResolve: body?.forceImageResolve !== false,
      publishIfValid: body?.publishIfValid !== false,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Erreur lors du traitement.",
      },
      { status: 500 },
    );
  }
}
