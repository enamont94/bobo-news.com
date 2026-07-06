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
  { id: "ingest", label: "Collecter les sources RSS", loadingLabel: "Collecte RSS en cours...", endpoint: "/api/admin/pipeline/ingest" },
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

  const isAnyLoading = Object.values(states).some((s) => s.loading) || diagnosticLoading;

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

  return (
    <section className="mt-6 border border-neutral-200 bg-white p-4 sm:mt-8 sm:p-5">
      <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">
        Pilotage de la production
      </h2>
      <p className="mt-1 text-xs text-neutral-500">
        Lancez manuellement les étapes de production éditoriale. Chaque action déclenche l&apos;endpoint Worker correspondant.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {ACTIONS.map((action) => {
          const state = states[action.id];
          const isRunAll = action.id === "run-all";

          return (
            <div key={action.id} className="space-y-1">
              <button
                type="button"
                onClick={() => runAction(action.id, action.endpoint)}
                disabled={isAnyLoading}
                aria-busy={state.loading}
                className={`touch-target px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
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

      <div className="mt-6 border-t border-neutral-100 pt-4">
        <h3 className="text-sm font-semibold text-neutral-900">Diagnostic de connexion</h3>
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
      </div>

      <p className="mt-4 text-[11px] text-neutral-400">
        Seuls les articles conformes aux règles éditoriales seront publiés par le Worker.
        Minimum requis : 10 000 caractères et image affichable.
      </p>
    </section>
  );
}
