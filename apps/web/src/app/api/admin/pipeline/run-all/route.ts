import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";
import { publishAllConformantDrafts } from "@/lib/server/pipeline-publish";

type Step = "ingest" | "cluster" | "draft" | "publish";

const STEPS: { name: Step; path: string; label: string; method: string }[] = [
  { name: "ingest", path: "/ingest", label: "Collecte RSS", method: "POST" },
  { name: "cluster", path: "/cluster", label: "Regroupement", method: "POST" },
  { name: "draft", path: "/draft/all", label: "Génération brouillons", method: "POST" },
];

export async function POST() {
  const completedSteps: Step[] = [];
  const results: Record<string, unknown> = {};

  for (const step of STEPS) {
    const result = await callWorker(step.path, { method: step.method });

    if (!result.ok) {
      return NextResponse.json({
        ok: false,
        failedStep: step.name,
        completedSteps,
        error: result.error ?? "WORKER_REQUEST_FAILED",
        message: `Étape « ${step.label} » échouée : ${result.message ?? "Réponse Worker vide ou invalide"}`,
        details: {
          status: result.status,
          rawText: result.rawText ?? "",
        },
      }, { status: result.status >= 400 && result.status < 600 ? result.status : 502 });
    }

    completedSteps.push(step.name);
    results[step.name] = result.data ?? {};
  }

  // Sequenced publication step
  const pubResult = await publishAllConformantDrafts();

  if (pubResult.errors.length > 0 && pubResult.publishedCount === 0) {
    return NextResponse.json({
      ok: false,
      failedStep: "publish" as Step,
      completedSteps,
      error: "PUBLISH_FAILED",
      message: `Étape « Publication » échouée : ${pubResult.errors.join(" | ")}`,
      details: {
        ignoredCount: pubResult.ignoredCount,
        ignoredReasons: pubResult.ignoredReasons,
      },
    }, { status: 400 });
  }

  completedSteps.push("publish");
  results["publish"] = {
    publishedCount: pubResult.publishedCount,
    ignoredCount: pubResult.ignoredCount,
    ignoredReasons: pubResult.ignoredReasons,
  };

  return NextResponse.json({
    ok: true,
    completedSteps,
    results,
  });
}
