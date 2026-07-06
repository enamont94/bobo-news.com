import { NextResponse } from "next/server";
import { publishAllConformantDrafts } from "@/lib/server/pipeline-publish";

export async function POST() {
  const result = await publishAllConformantDrafts();

  if (result.errors.length > 0 && result.publishedCount === 0) {
    return NextResponse.json({
      ok: false,
      step: "publish",
      status: 400,
      error: "PUBLISH_FAILED",
      message: result.errors.join(" | "),
      details: {
        ignoredCount: result.ignoredCount,
        ignoredReasons: result.ignoredReasons,
      },
    }, { status: 400 });
  }

  let message = `${result.publishedCount} article(s) publié(s)`;
  if (result.ignoredCount > 0) {
    message += `, ${result.ignoredCount} ignoré(s) : score/longueur insuffisants ou images manquantes.`;
  } else if (result.publishedCount === 0 && result.ignoredCount === 0) {
    message = "Aucun nouveau brouillon à publier.";
  }

  return NextResponse.json({
    ok: true,
    step: "publish",
    status: 200,
    data: {
      publishedCount: result.publishedCount,
      ignoredCount: result.ignoredCount,
      ignoredReasons: result.ignoredReasons,
    },
    message,
  });
}
