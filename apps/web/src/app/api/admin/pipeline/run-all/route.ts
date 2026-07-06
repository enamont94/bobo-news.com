import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

type Step = "ingest" | "cluster" | "draft" | "publish";

const STEPS: { name: Step; path: string; label: string; method: string }[] = [
  { name: "ingest", path: "/ingest", label: "Collecte RSS", method: "POST" },
  { name: "cluster", path: "/cluster", label: "Regroupement", method: "POST" },
  { name: "draft", path: "/draft", label: "Génération brouillons", method: "POST" },
  { name: "publish", path: "/publish", label: "Publication", method: "POST" },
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

  return NextResponse.json({
    ok: true,
    completedSteps,
    results,
  });
}
