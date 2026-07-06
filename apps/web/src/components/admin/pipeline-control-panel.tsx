"use client";

import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";

type ActionId = "ingest" | "cluster" | "draft" | "publish" | "run-all";

type Feedback = {
  kind: "success" | "error";
  message: string;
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

  const isAnyLoading = Object.values(states).some((s) => s.loading);

  const runAction = useCallback(
    async (id: ActionId, endpoint: string) => {
      setStates((prev) => ({ ...prev, [id]: { loading: true, feedback: null } }));

      try {
        const response = await fetch(endpoint, { method: "POST" });
        const result = (await response.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          message?: string;
          failedStep?: string;
          results?: Record<string, unknown>;
        };

        if (!response.ok || result.ok === false) {
          setStates((prev) => ({
            ...prev,
            [id]: { loading: false, feedback: { kind: "error", message: result.error ?? result.message ?? "Erreur inconnue." } },
          }));
          return;
        }

        setStates((prev) => ({
          ...prev,
          [id]: {
            loading: false,
            feedback: {
              kind: "success",
              message: result.message ?? "Action terminee.",
              details: result.results,
            },
          },
        }));

        setTimeout(() => router.refresh(), 1000);
      } catch {
        setStates((prev) => ({
          ...prev,
          [id]: { loading: false, feedback: { kind: "error", message: "Impossible de contacter la route serveur." } },
        }));
      }
    },
    [router],
  );

  return (
    <section className="mt-6 border border-neutral-200 bg-white p-4 sm:mt-8 sm:p-5">
      <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">
        Pilotage de la production
      </h2>
      <p className="mt-1 text-xs text-neutral-500">
        Lancez manuellement les etapes de production editoriale. Chaque action declenche l&apos;endpoint Worker correspondant.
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
                  {state.feedback.message}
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

      <p className="mt-4 text-[11px] text-neutral-400">
        Seuls les articles conformes aux regles editoriales seront publies par le Worker.
        Minimum requis : 10 000 caracteres et image affichable.
      </p>
    </section>
  );
}
