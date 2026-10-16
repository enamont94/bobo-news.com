"use client";

import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";

type ActionId = "ingest" | "cluster" | "draft" | "publish" | "run-all";

type Feedback = {
  kind: "success" | "error";
  message: string;
  status?: number;
  details?: Record<string, unknown>;
};

type ActionState = {
  loading: boolean;
  feedback: Feedback | null;
};

type AllStates = Record<ActionId, ActionState>;

const INITIAL_ACTION: ActionState = { loading: false, feedback: null };

const ACTIONS: { id: ActionId; label: string; loadingLabel: string; endpoint: string }[] = [
  { id: "ingest", label: "Collecter les flux RSS", loadingLabel: "Collecte RSS en cours...", endpoint: "/api/admin/pipeline/ingest" },
  { id: "cluster", label: "Regrouper les sujets", loadingLabel: "Regroupement en cours...", endpoint: "/api/admin/pipeline/cluster" },
  { id: "draft", label: "Générer les brouillons", loadingLabel: "Génération en cours...", endpoint: "/api/admin/pipeline/draft" },
  { id: "publish", label: "Publier les articles conformes", loadingLabel: "Publication en cours...", endpoint: "/api/admin/pipeline/publish" },
  { id: "run-all", label: "Lancer le cycle complet", loadingLabel: "Cycle complet en cours...", endpoint: "/api/admin/pipeline/run-all" },
];

export function PipelineControlPanel() {
  const router = useRouter();
  const [states, setStates] = useState<AllStates>(() => ({
    ingest: { ...INITIAL_ACTION },
    cluster: { ...INITIAL_ACTION },
    draft: { ...INITIAL_ACTION },
    publish: { ...INITIAL_ACTION },
    "run-all": { ...INITIAL_ACTION },
  }));

  // Diagnostic states
  const [diagnosticLoading, setDiagnosticLoading] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState<{
    ok: boolean;
    status: number;
    apiUrl: string;
    hasSecret: boolean;
    message?: string;
  } | null>(null);

  // OpenRouter diagnostic
  const [openRouterLoading, setOpenRouterLoading] = useState(false);
  const [openRouterResult, setOpenRouterResult] = useState<{
    ok: boolean;
    hasApiKey?: boolean;
    apiKeyMasked?: string | null;
    model?: string;
    fallbackModel?: string;
    durationMs?: number;
    keyInfo?: {
      status?: number | null;
      valid?: boolean;
      usage?: number | null;
      limit?: number | null;
      limitRemaining?: number | null;
      isFreeTier?: boolean | null;
      error?: string;
    } | null;
    primaryTest?: {
      ok: boolean;
      model: string;
      status?: number | null;
      durationMs?: number;
      contentLength?: number;
      sample?: string;
      error?: string;
    } | null;
    fallbackTest?: {
      ok: boolean;
      model: string;
      status?: number | null;
      durationMs?: number;
      contentLength?: number;
      sample?: string;
      error?: string;
    } | null;
    message?: string;
    error?: string;
  } | null>(null);
  const [isDryRun, setIsDryRun] = useState(true);
  const [isPublishDryRun, setIsPublishDryRun] = useState(true);

  const [generationLoading, setGenerationLoading] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [generateResult, setGenerateResult] = useState<{
    dryRun?: boolean; date?: string; publishedNow?: number; publishedBefore?: number;
    missingAfter?: number; targetTotal?: number;
    categories?: Record<string, { target: number; before: number; generated: number; published: number; blocked: number; after: number; missing: number }>;
    publishedArticles?: Array<{ category: string; title: string; contentLength?: number; image_kind?: string }>;
    blockedArticles?: Array<{ category: string; title: string; reason?: string; contentLength?: number; image_kind?: string }>;
  } | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const isAnyLoading = Object.values(states).some((s) => s.loading) || diagnosticLoading || generationLoading || publishLoading;

  const handleGenerateMissing = async (isLimited = false) => {
    setGenerationLoading(true);
    setGenerateError(null);
    setGenerateResult(null);

    const payload = isLimited
      ? {
          date: "today",
          targetPerCategory: 1,
          dryRun: false,
          categories: ["France", "International", "Tech", "Sport", "Politique", "Science", "Culture"],
          forceGenerate: true,
          forceImageResolve: true,
          publishIfValid: true,
        }
      : {
          date: "today",
          targetPerCategory: 2,
          dryRun: isDryRun,
          forceGenerate: true,
          forceImageResolve: true,
          publishIfValid: true,
        };

    try {
      const response = await fetch("/api/admin/editorial/generate-missing", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        setGenerateError(data.error || "Une erreur s'est produite lors de la génération.");
      } else {
        setGenerateResult(data);
        if (!isDryRun || isLimited) {
          setTimeout(() => router.refresh(), 1500);
        }
      }
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : "Erreur de connexion.");
    } finally {
      setGenerationLoading(false);
    }
  };

  const handlePublishReady = async (isLimited = false) => {
    setPublishLoading(true);
    setGenerateError(null);
    setGenerateResult(null);

    const payload = {
      dryRun: isPublishDryRun,
      limited: isLimited,
    };

    try {
      const response = await fetch('/api/admin/editorial/publish-ready', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        setGenerateError(data.error || 'Erreur lors de la publication.');
      } else {
        setGenerateResult(data);
        if (!isPublishDryRun || isLimited) {
          setTimeout(() => router.refresh(), 1500);
        }
      }
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : 'Erreur de connexion.');
    } finally {
      setPublishLoading(false);
    }
  };

  const runAction = useCallback(
    async (id: ActionId, endpoint: string) => {
      setStates((prev) => ({ ...prev, [id]: { loading: true, feedback: null } }));

      try {
        const response = await fetch(endpoint, { method: "POST" });
        const text = await response.text();
        let result: {
          ok?: boolean;
          error?: string;
          message?: string;
          failedStep?: string;
          results?: Record<string, unknown>;
          status?: number;
          details?: Record<string, unknown>;
          data?: Record<string, unknown>;
        } | null = null;

        if (text.trim().length > 0) {
          try {
            result = JSON.parse(text);
          } catch {
            result = null;
          }
        }

        if (!response.ok || !result || result.ok === false) {
          let errorMsg = result?.message || result?.error || "Erreur de communication avec la route Next.js.";
          
          if (errorMsg.includes("Unexpected end of JSON input") || !result) {
            errorMsg = "Le Worker a retourné une réponse vide ou non JSON. Vérifiez l'URL Worker, ADMIN_SECRET et les logs Cloudflare.";
          }

          setStates((prev) => ({
            ...prev,
            [id]: {
              loading: false,
              feedback: {
                kind: "error",
                message: errorMsg,
                status: result?.status ?? response.status,
                details: result?.details ?? undefined,
              },
            },
          }));
          return;
        }

        setStates((prev) => ({
          ...prev,
          [id]: {
            loading: false,
            feedback: {
              kind: "success",
              message: result.message ?? "Action terminée avec succès.",
              status: response.status,
              details: result.results ?? result.data ?? undefined,
            },
          },
        }));

        setTimeout(() => router.refresh(), 1000);
      } catch (err) {
        setStates((prev) => ({
          ...prev,
          [id]: {
            loading: false,
            feedback: {
              kind: "error",
              message: err instanceof Error ? err.message : "Impossible de contacter la route serveur.",
            },
          },
        }));
      }
    },
    [router],
  );

  const runDiagnostic = useCallback(async () => {
    setDiagnosticLoading(true);
    setDiagnosticResult(null);

    try {
      const response = await fetch("/api/admin/pipeline/status");
      const text = await response.text();
      let result: {
        ok?: boolean;
        error?: string;
        message?: string;
        failedStep?: string;
        results?: Record<string, unknown>;
        status?: number;
        details?: Record<string, unknown>;
        data?: Record<string, unknown>;
      } | null = null;

      if (text.trim().length > 0) {
        try {
          result = JSON.parse(text);
        } catch {
          result = null;
        }
      }

      if (response.ok && result && result.ok) {
        setDiagnosticResult({
          ok: true,
          status: response.status,
          apiUrl: "Configurée (Masquée)",
          hasSecret: true,
        });
      } else {
        setDiagnosticResult({
          ok: false,
          status: result?.status ?? response.status,
          apiUrl: result?.error === "MISSING_BOBONEWS_API_URL" ? "Absente ❌" : "Configurée (Masquée)",
          hasSecret: result?.error !== "MISSING_ADMIN_SECRET",
          message: result?.message ?? "Le Worker a retourné une réponse invalide ou non JSON.",
        });
      }
    } catch (err) {
      setDiagnosticResult({
        ok: false,
        status: 502,
        apiUrl: "Inconnue",
        hasSecret: false,
        message: err instanceof Error ? err.message : "Erreur de connexion réseau.",
      });
    } finally {
      setDiagnosticLoading(false);
    }
  }, []);

  const runOpenRouterDiagnostic = useCallback(async () => {
    setOpenRouterLoading(true);
    setOpenRouterResult(null);
    try {
      const response = await fetch('/api/admin/editorial/openrouter-diagnostic', {
        method: 'POST',
        signal: AbortSignal.timeout(70_000),
      });
      const data = await response.json().catch(() => null);
      if (!data) {
        setOpenRouterResult({ ok: false, error: `Réponse invalide du serveur (HTTP ${response.status}).` });
        return;
      }
      setOpenRouterResult(data);
    } catch (err) {
      const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      setOpenRouterResult({
        ok: false,
        error: isTimeout ? 'Le diagnostic a dépassé 70 secondes (timeout).' : err instanceof Error ? err.message : 'Erreur de connexion',
      });
    } finally {
      setOpenRouterLoading(false);
    }
  }, []);


  return (
    <section className="mt-6 border border-neutral-200 bg-white p-4 sm:mt-8 sm:p-5">
      <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">
        Pilotage de la production
      </h2>
      <p className="mt-1 text-xs text-neutral-500">
        Lancez manuellement les étapes de production éditoriale. Chaque action déclenche l&apos;endpoint Worker correspondant.
      </p>

      {/* Bouton principal de génération automatique */}
      <div className="mt-4 mb-6 border-b border-neutral-100 pb-5">
        <div className="flex items-center gap-2">
          <span className="bg-neutral-950 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase">Recommandé</span>
          <h3 className="text-sm font-bold text-neutral-900">Génération Automatisée Globale</h3>
        </div>
        <p className="mt-1 text-xs text-neutral-500">
          Génère les articles manquants. Vous pouvez lancer une simulation (Dry Run) ou une génération réelle contrôlée.
        </p>
        <div className="mt-3 grid gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <button
            type="button"
            onClick={() => handleGenerateMissing(false)}
            disabled={isAnyLoading}
            aria-busy={generationLoading}
            className={`touch-target w-full px-5 py-3 text-sm font-bold text-white transition sm:w-auto bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {generationLoading ? "Génération en cours…" : isDryRun ? "Simuler les articles manquants" : "Générer les articles manquants"}
          </button>

          <button
            type="button"
            onClick={() => handleGenerateMissing(true)}
            disabled={isAnyLoading}
            className={`touch-target w-full px-5 py-3 text-sm font-bold text-white transition sm:w-auto bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {generationLoading ? "Génération en cours…" : "Génération réelle limitée (1/catégorie)"}
          </button>
          
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-700">
            <input
              type="checkbox"
              checked={isDryRun}
              onChange={(e) => setIsDryRun(e.target.checked)}
              className="h-4 w-4"
              disabled={generationLoading || publishLoading}
            />
            Simulation seulement (Dry Run)
          </label>
                <button
          type="button"
          onClick={() => handlePublishReady(false)}
          disabled={isAnyLoading}
          className={`touch-target w-full px-5 py-3 text-sm font-bold text-white transition sm:w-auto bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {publishLoading ? "Publication en cours…" : "Publier les articles conformes"}
        </button>
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-700">
          <input
            type="checkbox"
            checked={isPublishDryRun}
            onChange={(e) => setIsPublishDryRun(e.target.checked)}
            className="h-4 w-4"
            disabled={generationLoading || publishLoading}
          />
          Publication seulement (Dry Run)
        </label>
      </div>

        {generateError && (
          <div className="mt-3 rounded border border-red-200 bg-red-50 p-3 text-xs text-red-800 font-mono">
            <strong>Erreur du Worker :</strong> {generateError}
          </div>
        )}

        {generateResult && (
          <div className="mt-4 rounded border border-neutral-200 bg-neutral-50 p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
              <h4 className="text-sm font-bold text-neutral-900">
                Rapport de génération {generateResult.dryRun ? "(Simulation)" : "(Réel)"} - {generateResult.date}
              </h4>
              <span className={`px-2 py-0.5 text-xs font-semibold rounded ${generateResult.dryRun ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                {generateResult.dryRun ? "Dry Run" : "Réel"}
              </span>
            </div>

            <div className="grid gap-3 text-center grid-cols-2 sm:grid-cols-4">
              <div className="bg-white border border-neutral-100 p-2.5 rounded">
                <p className="text-[10px] text-neutral-500 uppercase font-bold">
                  {generateResult.dryRun ? "Articles qui seraient générés" : "Publiés Avant"}
                </p>
                <p className="text-lg font-bold text-neutral-950">
                  {generateResult.dryRun ? `+${generateResult.publishedNow ?? 0}` : generateResult.publishedBefore ?? 0}
                </p>
              </div>
              <div className="bg-white border border-neutral-100 p-2.5 rounded">
                <p className="text-[10px] text-neutral-500 uppercase font-bold">
                  {generateResult.dryRun ? "Articles qui seraient publiés" : "Générés et Publiés"}
                </p>
                <p className="text-lg font-bold text-emerald-600">
                  +{generateResult.publishedNow ?? 0}
                </p>
              </div>
              <div className="bg-white border border-neutral-100 p-2.5 rounded">
                <p className="text-[10px] text-neutral-500 uppercase font-bold">
                  {generateResult.dryRun ? "Articles réellement publiés" : "Bloqués (Qualité)"}
                </p>
                <p className="text-lg font-bold text-neutral-950">
                  {generateResult.dryRun ? "0" : generateResult.blockedArticles?.length ?? 0}
                </p>
              </div>
              <div className="bg-white border border-neutral-100 p-2.5 rounded">
                <p className="text-[10px] text-neutral-500 uppercase font-bold">
                  {generateResult.dryRun ? "Mode" : "Cible Restante"}
                </p>
                <p className="text-lg font-bold text-neutral-950">
                  {generateResult.dryRun ? "Simulation" : `${generateResult.missingAfter ?? 0} / ${generateResult.targetTotal ?? 0}`}
                </p>
              </div>
            </div>

            {/* Category table */}
            <div className="overflow-x-auto border border-neutral-200 bg-white rounded">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase font-bold text-neutral-500">
                    <th className="p-2">Catégorie</th>
                    <th className="p-2 text-center">Cible</th>
                    <th className="p-2 text-center">Avant</th>
                    <th className="p-2 text-center">Générés</th>
                    <th className="p-2 text-center">Publiés</th>
                    <th className="p-2 text-center">Bloqués</th>
                    <th className="p-2 text-center">Après</th>
                    <th className="p-2 text-center">Manquant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {Object.entries(generateResult.categories ?? {}).map(([cat, stat]) => (
                    <tr key={cat} className="hover:bg-neutral-50">
                      <td className="p-2 font-bold text-neutral-900">{cat}</td>
                      <td className="p-2 text-center">{stat.target}</td>
                      <td className="p-2 text-center">{stat.before}</td>
                      <td className="p-2 text-center">{stat.generated}</td>
                      <td className="p-2 text-center text-emerald-600 font-semibold">+{stat.published}</td>
                      <td className={`p-2 text-center font-semibold ${stat.blocked > 0 ? "text-red-500" : "text-neutral-500"}`}>{stat.blocked}</td>
                      <td className="p-2 text-center font-bold">{stat.after}</td>
                      <td className={`p-2 text-center font-bold ${stat.missing > 0 ? "text-amber-600" : "text-emerald-600"}`}>{stat.missing}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Details of published articles */}
            {(generateResult.publishedArticles?.length ?? 0) > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-neutral-800">Articles générés et publiés :</p>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {(generateResult.publishedArticles ?? []).map((art, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-xs bg-white border border-neutral-100 p-2 rounded">
                      <div className="flex items-center gap-2 truncate">
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase">{art.category}</span>
                        <span className="font-semibold text-neutral-900 truncate" title={art.title}>{art.title}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[10px] text-neutral-500">
                        <span>{(art.contentLength ?? 0).toLocaleString()} chars</span>
                        <span className="bg-neutral-100 text-neutral-800 px-1 rounded">{art.image_kind}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Details of blocked articles */}
            {(generateResult.blockedArticles?.length ?? 0) > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-neutral-800">Articles bloqués (non conformes) :</p>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {(generateResult.blockedArticles ?? []).map((art, idx: number) => (
                    <div key={idx} className="flex items-center justify-between text-xs bg-white border border-neutral-100 p-2 rounded">
                      <div className="flex items-center gap-2 truncate">
                        <span className="bg-red-100 text-red-800 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase">{art.category}</span>
                        <span className="font-semibold text-neutral-950 truncate" title={art.title}>{art.title}</span>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[10px]">
                        <span className="bg-red-50 text-red-700 border border-red-100 px-1.5 py-0.5 rounded">{art.reason}</span>
                        <span className="text-neutral-500">{(art.contentLength ?? 0).toLocaleString()} chars</span>
                        <span className="bg-neutral-100 text-neutral-600 px-1 rounded">{art.image_kind || "n/a"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-start sm:gap-3">
        {ACTIONS.map((action) => {
          const state = states[action.id];
          const isRunAll = action.id === "run-all";

          return (
            <div key={action.id} className={`min-w-0 space-y-1 ${isRunAll ? "col-span-2" : ""}`}>
              <button
                type="button"
                onClick={() => runAction(action.id, action.endpoint)}
                disabled={isAnyLoading}
                aria-busy={state.loading}
                className={`touch-target h-full w-full px-3 py-2.5 text-sm font-semibold disabled:cursor-not-allowed sm:w-auto sm:px-4 disabled:opacity-50 ${
                  state.feedback?.kind === "error"
                    ? "border border-red-200 bg-red-50 text-red-800"
                    : state.feedback?.kind === "success"
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                      : isRunAll
                        ? "border border-neutral-950 bg-neutral-950 text-white"
                        : "border border-neutral-200 bg-white text-neutral-950"
                }`}
              >
                {state.loading ? action.loadingLabel : action.label}
              </button>
              {state.feedback && (
                <p
                  className={`text-xs leading-5 ${state.feedback.kind === "error" ? "text-red-700" : "text-emerald-700"}`}
                  aria-live="polite"
                >
                  {state.feedback.message} {state.feedback.status ? `(HTTP ${state.feedback.status})` : ""}
                  {state.feedback.details && (
                    <span className="block font-mono text-[10px] text-neutral-500">
                      {JSON.stringify(state.feedback.details, null, 1)}
                    </span>
                  )}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <details className="group mt-6 border-t border-neutral-100 pt-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-neutral-900">
          Diagnostics techniques
          <span className="text-neutral-500 transition-transform group-open:rotate-180" aria-hidden="true">▾</span>
        </summary>
        <h3 className="mt-2 text-sm font-semibold text-neutral-900">Diagnostic de connexion</h3>
        <button
          type="button"
          onClick={runDiagnostic}
          disabled={isAnyLoading}
          className="mt-2 touch-target px-3 py-2 text-xs font-semibold border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
        >
          {diagnosticLoading ? "Diagnostic en cours..." : "Tester la connexion Worker"}
        </button>
        {diagnosticResult && (
          <div className="mt-3 text-xs font-mono bg-neutral-50 p-2.5 border border-neutral-100 rounded space-y-1">
            <p>Worker joignable : {diagnosticResult.ok ? "Oui ✅" : "Non ❌"}</p>
            <p>Statut HTTP : {diagnosticResult.status}</p>
            <p>API URL : {diagnosticResult.apiUrl}</p>
            <p>ADMIN_SECRET configuré : {diagnosticResult.hasSecret ? "Oui ✅" : "Non ❌"}</p>
            {diagnosticResult.message && <p className="mt-1 text-red-600 font-sans">Message : {diagnosticResult.message}</p>}
          </div>
        )}

        <h3 className="mt-5 text-sm font-semibold text-neutral-900">Diagnostic OpenRouter (génération LLM)</h3>
        <p className="mt-1 text-[11px] text-neutral-500">
          Vérifie la clé API côté Worker Cloudflare, l&apos;état des crédits, et fait un vrai appel court sur le modèle principal et le modèle de secours.
        </p>
        <button
          type="button"
          onClick={runOpenRouterDiagnostic}
          disabled={isAnyLoading || openRouterLoading}
          className="mt-2 touch-target px-3 py-2 text-xs font-semibold border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
        >
          {openRouterLoading ? "Test OpenRouter en cours..." : "Tester OpenRouter"}
        </button>
        {openRouterResult && (
          <div className="mt-3 text-xs font-mono bg-neutral-50 p-2.5 border border-neutral-100 rounded space-y-1">
            <p>OpenRouter fonctionnel : {openRouterResult.ok ? "Oui ✅" : "Non ❌"}</p>
            {openRouterResult.hasApiKey !== undefined && (
              <p>Clé API Worker : {openRouterResult.hasApiKey ? `Présente (${openRouterResult.apiKeyMasked ?? "masquée"})` : "Absente ❌"}</p>
            )}
            {openRouterResult.keyInfo && (
              <p>
                Crédits : {openRouterResult.keyInfo.valid ? "clé valide" : "clé invalide ❌"}
                {typeof openRouterResult.keyInfo.usage === "number" ? ` — utilisés : $${openRouterResult.keyInfo.usage.toFixed(4)}` : ""}
                {openRouterResult.keyInfo.limit !== null && openRouterResult.keyInfo.limit !== undefined ? ` — limite : $${openRouterResult.keyInfo.limit}` : ""}
                {typeof openRouterResult.keyInfo.limitRemaining === "number" ? ` — restant : $${openRouterResult.keyInfo.limitRemaining.toFixed(4)}` : ""}
              </p>
            )}
            {openRouterResult.primaryTest && (
              <p className={openRouterResult.primaryTest.ok ? "text-emerald-700" : "text-red-600"}>
                Modèle principal ({openRouterResult.primaryTest.model}) : {openRouterResult.primaryTest.ok
                  ? `OK ✅ — HTTP ${openRouterResult.primaryTest.status}, ${openRouterResult.primaryTest.durationMs} ms, ${openRouterResult.primaryTest.contentLength} caractères`
                  : `Échec ❌ — HTTP ${openRouterResult.primaryTest.status ?? "n/a"} : ${openRouterResult.primaryTest.error}`}
              </p>
            )}
            {openRouterResult.fallbackTest && (
              <p className={openRouterResult.fallbackTest.ok ? "text-emerald-700" : "text-red-600"}>
                Modèle secours ({openRouterResult.fallbackTest.model}) : {openRouterResult.fallbackTest.ok
                  ? `OK ✅ — HTTP ${openRouterResult.fallbackTest.status}, ${openRouterResult.fallbackTest.durationMs} ms, ${openRouterResult.fallbackTest.contentLength} caractères`
                  : `Échec ❌ — HTTP ${openRouterResult.fallbackTest.status ?? "n/a"} : ${openRouterResult.fallbackTest.error}`}
              </p>
            )}
            {typeof openRouterResult.durationMs === "number" && <p>Durée totale : {openRouterResult.durationMs} ms</p>}
            {openRouterResult.error && <p className="text-red-600 font-sans">Erreur : {openRouterResult.error}</p>}
          </div>
        )}
      </details>

      <p className="mt-4 text-[11px] text-neutral-400">
        Seuls les articles conformes aux règles éditoriales seront publiés par le Worker.
        Minimum requis : 10 000 caractères et image affichable.
      </p>
    </section>
  );
}
