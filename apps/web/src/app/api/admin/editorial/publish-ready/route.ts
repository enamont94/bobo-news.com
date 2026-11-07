import { NextResponse } from "next/server";
import { publishReadyArticles } from "@/services/publish-ready.service";

export const maxDuration = 120;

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
    const dryRun = body?.dryRun !== false;
    const result = await publishReadyArticles({ dryRun, limit: typeof body?.limit === "number" ? body.limit : undefined });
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
