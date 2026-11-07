"use client";

import { LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type BulkResult = {
  ok?: boolean;
  remainingCount?: number;
  stoppedEarly?: boolean;
  candidatesTotal?: number;
  error?: string;
  analyzedCount?: number;
  processedCount?: number;
  repairedCount?: number;
  blockedCount?: number;
  skippedCount?: number;
  failedCount?: number;
  reasons?: Record<string, number>;
  details?: Array<{ title?: string; slug?: string; status?: string; publicationBlockedReasonAfter?: string | null; publicConforming?: boolean; reason?: string }>;
  publishedNow?: number;
  publishedCount?: number;
  publishedArticles?: Array<{ title?: string; slug?: string; category?: string }>;
  blockedArticles?: Array<{ title?: string; reason?: string; contentLength?: number }>;
};

export function ArticlesBulkActions() {
  const lock = useRef(false);
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [result, setResult] = useState<BulkResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(label: string, endpoint: string, body: Record<string, unknown>) {
    if (lock.current) return;
    lock.current = true;
    setPending(label);
    setResult(null);
    setError(null);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        signal: AbortSignal.timeout(100_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => null)) as BulkResult | null;
      if (!response.ok || data?.ok !== true) {
        throw new Error(data?.error ?? (response.status === 401 ? "Votre session a expiré. Reconnectez-vous." : `Le serveur n’a pas confirmé le résultat (HTTP ${response.status}). Vérifiez les articles avant de relancer.`));
      }
      setResult(data);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur inattendue.";
      const uncertain = err instanceof TypeError || (err instanceof Error && ["TimeoutError", "AbortError"].includes(err.name));
      setError(uncertain ? "La connexion a été interrompue avant la confirmation. Certains articles peuvent déjà avoir été traités. Actualisez la liste et vérifiez leur état avant de relancer." : message);
      console.error(`[ArticlesBulkActions] ${label} failed`, err);
    } finally {
      lock.current = false;
      setPending(null);
    }
  }

  return (
    <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-neutral-950">Traiter les articles</h2>
          <p className="mt-1 text-xs text-neutral-500">Procédez par petits lots. La publication vérifie les critères éditoriaux.</p>
        </div>
        <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-2">
          <button
            type="button"
            disabled={Boolean(pending)} aria-busy={Boolean(pending)}
            onClick={() => run("publish", "/api/admin/editorial/publish-ready", { dryRun: false, limit: 5 })}
            className="min-h-12 rounded-lg border border-neutral-950 bg-neutral-950 px-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {pending === "publish" ? "Publication en cours…" : "Publier un lot (5 maximum)"}
          </button>
          <button
            type="button"
            disabled={Boolean(pending)} aria-busy={Boolean(pending)}
            onClick={() => run("repair", "/api/admin/editorial/repair-existing", { dryRun: false, limit: 3, timeBudgetMs: 20_000, repairContent: true, repairImages: true, publishIfValid: false })}
            className="min-h-12 rounded-lg border border-neutral-300 px-3 text-sm font-semibold text-neutral-800 disabled:opacity-50"
          >
            {pending === "repair" ? "Réparation en cours…" : "Réparer un lot (3 maximum)"}
          </button>
        </div>
      </div>
      <div role="status" aria-live="polite" aria-atomic="true">
        {pending && <p className="mt-3 flex items-start gap-2 text-sm text-neutral-700"><LoaderCircle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 motion-safe:animate-spin" />{pending === "repair" ? "Réparation du lot en cours…" : "Publication du lot en cours…"} Patientez jusqu’à la confirmation.</p>}
      </div>
      {error ? <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p> : null}
      {result ? (
        <div role="status" className="mt-3 grid grid-cols-2 gap-2 break-words text-sm text-neutral-700 sm:grid-cols-4">
          {result.stoppedEarly && <p className="col-span-2 rounded-lg bg-amber-50 p-3 text-amber-900 sm:col-span-4">Lot interrompu avant la fin. Vérifiez les articles traités avant de poursuivre.</p>}
          {typeof result.remainingCount === "number" && result.remainingCount > 0 && <p className="col-span-2 sm:col-span-4">{result.remainingCount} article(s) restent à traiter lors d’un prochain lot.</p>}
          <Report label="Analysés" value={result.analyzedCount ?? result.processedCount ?? 0} />
          <Report label="Publies/Repares" value={result.publishedNow ?? result.publishedCount ?? result.repairedCount ?? 0} />
          <Report label="Ignores" value={result.skippedCount ?? 0} />
          <Report label="Bloques/Echecs" value={(result.blockedCount ?? result.blockedArticles?.length ?? 0) + (result.failedCount ?? 0)} />
          <div className="col-span-2 sm:col-span-4">
            <p className="font-semibold text-neutral-950">Raisons restantes</p>
            <p>{formatReasons(result.reasons) || result.blockedArticles?.map((item) => item.reason).filter(Boolean).join(", ") || result.details?.map(item => item.reason).filter(Boolean).join(", ") || "Aucune raison restante signalee."}</p>
          </div>
          {(result.publishedArticles?.length ?? 0) > 0 ? (
            <div className="col-span-2 sm:col-span-4">
              <p className="font-semibold text-neutral-950">URLs publiees</p>
              <p>{result.publishedArticles?.map((item) => item.slug ? `/articles/${item.slug}` : item.title).join(", ")}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function Report({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-neutral-100 bg-neutral-50 p-2">
      <p className="text-neutral-500">{label}</p>
      <p className="text-lg font-semibold text-neutral-950">{value.toLocaleString("fr-FR")}</p>
    </div>
  );
}

function formatReasons(reasons?: Record<string, number>) {
  if (!reasons) return "";
  return Object.entries(reasons).map(([reason, count]) => `${reason}: ${count}`).join(", ");
}
