import { NextResponse } from "next/server";
import { repairExistingArticles } from "@/services/editorial-admin.service";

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
    const result = await repairExistingArticles({
      dryRun: body?.dryRun !== false,
      limit: typeof body?.limit === "number" ? body.limit : 10,
      category: typeof body?.category === "string" ? body.category : undefined,
      repairContent: body?.repairContent !== false,
      repairImages: body?.repairImages !== false,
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
