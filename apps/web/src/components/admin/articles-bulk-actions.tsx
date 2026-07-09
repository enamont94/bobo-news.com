"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type BulkResult = {
  ok?: boolean;
  error?: string;
  analyzedCount?: number;
  processedCount?: number;
  repairedCount?: number;
  blockedCount?: number;
  skippedCount?: number;
  failedCount?: number;
  reasons?: Record<string, number>;
  details?: Array<{ title?: string; slug?: string; status?: string; publicationBlockedReasonAfter?: string | null; publicConforming?: boolean }>;
  publishedNow?: number;
  publishedCount?: number;
  publishedArticles?: Array<{ title?: string; slug?: string; category?: string }>;
  blockedArticles?: Array<{ title?: string; reason?: string; contentLength?: number }>;
};

export function ArticlesBulkActions() {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [result, setResult] = useState<BulkResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(label: string, endpoint: string, body: Record<string, unknown>) {
    setPending(label);
    setResult(null);
    setError(null);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => null)) as BulkResult | null;
      if (!response.ok || data?.ok === false) {
        throw new Error(data?.error ?? `Action refusee (HTTP ${response.status}).`);
      }
      setResult(data);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur inattendue.";
      setError(message);
      console.error(`[ArticlesBulkActions] ${label} failed`, err);
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="border border-neutral-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-neutral-950">Actions globales</h2>
          <p className="mt-1 text-xs text-neutral-500">Les actions revalident les criteres stricts avant publication.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={Boolean(pending)}
            onClick={() => run("publish", "/api/admin/editorial/publish-ready", { dryRun: false })}
            className="min-h-10 border border-neutral-950 bg-neutral-950 px-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {pending === "publish" ? "Publication..." : "Publier tous les articles conformes"}
          </button>
          <button
            type="button"
            disabled={Boolean(pending)}
            onClick={() => run("repair", "/api/admin/editorial/repair-existing", { dryRun: false, limit: 100, repairContent: true, repairImages: true, publishIfValid: false })}
            className="min-h-10 border border-neutral-300 px-3 text-sm font-semibold text-neutral-800 disabled:opacity-50"
          >
            {pending === "repair" ? "Reparation..." : "Reparer tous les articles bloques"}
          </button>
        </div>
      </div>
      {error ? <p className="mt-3 text-sm font-medium text-red-700">{error}</p> : null}
      {result ? (
        <div className="mt-3 grid gap-2 text-xs text-neutral-700 sm:grid-cols-4">
          <Report label="Analyses" value={result.analyzedCount ?? result.processedCount ?? 0} />
          <Report label="Publies/Repares" value={result.publishedNow ?? result.publishedCount ?? result.repairedCount ?? 0} />
          <Report label="Ignores" value={result.skippedCount ?? 0} />
          <Report label="Bloques/Echecs" value={(result.blockedCount ?? result.blockedArticles?.length ?? 0) + (result.failedCount ?? 0)} />
          <div className="sm:col-span-4">
            <p className="font-semibold text-neutral-950">Raisons restantes</p>
            <p>{formatReasons(result.reasons) || result.blockedArticles?.map((item) => item.reason).filter(Boolean).join(", ") || "Aucune raison restante signalee."}</p>
          </div>
          {(result.publishedArticles?.length ?? 0) > 0 ? (
            <div className="sm:col-span-4">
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
