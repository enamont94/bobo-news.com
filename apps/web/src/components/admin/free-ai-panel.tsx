"use client";

import { useCallback, useEffect, useState } from "react";

type Status = {
  ok: boolean;
  error?: string;
  engine?: string;
  openRouterOptional?: boolean;
  serperOptional?: boolean;
  models?: { write: string[]; review: string[]; assist: string[] };
  today?: { neurons: number; limit: number; exhausted: boolean };
  history?: Array<{ day: string; stage: string; neurons: number; calls: number; failures: number }>;
};

type TestResult = { ok: boolean; error?: string; results?: Record<string, { ok: boolean; model?: string; durationMs: number; text?: string; error?: string }> };

const STAGE_LABELS: Record<string, string> = {
  ai_test_write: "Rédaction",
  editorial_review: "Relecture",
  article_question: "Assistant",
  openrouter_generation: "Rédaction",
  openrouter_enrich: "Complément",
  openrouter_correct: "Correction",
};

const modelName = (model?: string) => (model ?? "").replace(/^@cf\/[^/]+\//, "");

/** Moteur IA gratuit (Cloudflare Workers AI) : consommation et test réel. */
export function FreeAiPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [test, setTest] = useState<TestResult | null>(null);
  const [testing, setTesting] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/ai", { cache: "no-store" });
      setStatus((await response.json()) as Status);
    } catch {
      setStatus({ ok: false, error: "Worker injoignable." });
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const runTest = async () => {
    setTesting(true);
    setTest(null);
    try {
      const response = await fetch("/api/admin/ai", { method: "POST" });
      setTest((await response.json()) as TestResult);
    } catch {
      setTest({ ok: false, error: "Le test n'a pas abouti." });
    } finally {
      setTesting(false);
      void load();
    }
  };

  const today = status?.today;
  const percent = today ? Math.min(100, Math.round((today.neurons / today.limit) * 100)) : 0;
  const byStage = new Map<string, number>();
  const todayKey = new Date().toISOString().slice(0, 10);
  for (const row of status?.history ?? []) {
    if (row.day !== todayKey) continue;
    const label = STAGE_LABELS[row.stage] ?? row.stage;
    byStage.set(label, (byStage.get(label) ?? 0) + Number(row.neurons));
  }

  return (
    <section className="mt-5">
      <h3 className="text-sm font-semibold text-neutral-900">Moteur IA gratuit (Cloudflare Workers AI)</h3>
      <p className="mt-1 text-[11px] text-neutral-500">
        Rédaction, relecture et assistant sans crédit ni abonnement : allocation gratuite du compte Cloudflare, remise à zéro chaque jour à 2 h (heure de Paris).
        OpenRouter et Serper ne sont utilisés que s&apos;ils sont configurés.
      </p>

      {status && !status.ok ? <p className="mt-2 text-xs text-red-600">{status.error ?? "État indisponible."}</p> : null}

      {today ? (
        <div className="mt-3">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-semibold text-neutral-800">Aujourd&apos;hui : {today.neurons.toLocaleString("fr-FR")} / {today.limit.toLocaleString("fr-FR")} neurones</span>
            <span className={today.exhausted || percent >= 95 ? "text-red-600" : "text-neutral-500"}>{today.exhausted ? "Allocation épuisée" : `${percent} %`}</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded bg-neutral-100" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className={`h-full ${percent >= 95 ? "bg-red-500" : percent >= 75 ? "bg-amber-500" : "bg-emerald-600"}`} style={{ width: `${percent}%` }} />
          </div>
          {byStage.size ? (
            <p className="mt-1 text-[11px] text-neutral-500">
              {[...byStage.entries()].map(([label, neurons]) => `${label} ${Math.round(neurons)}`).join(" · ")}
            </p>
          ) : null}
          {status?.models ? (
            <p className="mt-1 text-[11px] text-neutral-500">
              Rédaction : {modelName(status.models.write[0])} · Relecture : {modelName(status.models.review[0])} · Assistant : {modelName(status.models.assist[0])}
            </p>
          ) : null}
          <p className="mt-1 text-[11px] text-neutral-500">
            Secours payants : OpenRouter {status?.openRouterOptional ? "configuré" : "non configuré"} · Serper {status?.serperOptional ? "configuré" : "non configuré"}
          </p>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => void runTest()}
        disabled={testing}
        className="mt-3 touch-target px-3 py-2 text-xs font-semibold border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
      >
        {testing ? "Test en cours…" : "Tester l'IA (rédaction, relecture, assistant)"}
      </button>

      {test ? (
        <div className="mt-3 space-y-1 rounded border border-neutral-100 bg-neutral-50 p-2.5 text-xs">
          {test.error ? <p className="text-red-600">{test.error}</p> : null}
          {Object.entries(test.results ?? {}).map(([stage, result]) => (
            <p key={stage} className={result.ok ? "text-emerald-700" : "text-red-600"}>
              {STAGE_LABELS[stage] ?? stage} : {result.ok ? `OK, ${modelName(result.model)}, ${(result.durationMs / 1000).toFixed(1)} s` : `échec, ${result.error}`}
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
