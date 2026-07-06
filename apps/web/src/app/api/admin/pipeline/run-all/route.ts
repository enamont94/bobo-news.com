import { NextResponse } from "next/server";
import { callPipelineEndpoint, type PipelineResult } from "@/lib/pipeline-worker";

type Step = "ingest" | "cluster" | "draft" | "publish";

const STEPS: { name: Step; path: string; label: string }[] = [
  { name: "ingest", path: "/ingest", label: "Collecte RSS" },
  { name: "cluster", path: "/cluster", label: "Regroupement" },
  { name: "draft", path: "/draft", label: "Generation brouillons" },
  { name: "publish", path: "/publish", label: "Publication" },
];

export async function POST() {
  if (!process.env.ADMIN_SECRET) {
    return NextResponse.json({ ok: false, error: "MISSING_SERVER_CONFIG", message: "Configuration serveur incomplete." }, { status: 500 });
  }

  const results: Record<string, unknown> = {};

  for (const step of STEPS) {
    try {
      const result = await callPipelineEndpoint<PipelineResult>(step.path);
      results[step.name] = result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erreur inconnue";
      return NextResponse.json({
        ok: false,
        failedStep: step.name,
        message: `Etape « ${step.label} » echouee : ${message}`,
        results,
      }, { status: 502 });
    }
  }

  return NextResponse.json({
    ok: true,
    message: "Cycle complet termine avec succes.",
    results,
  });
}
