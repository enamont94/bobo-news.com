"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type RepairResultDetail = {
  title: string;
  slug: string;
  status: string;
  contentLengthBefore: number;
  contentLengthAfter: number;
  imageKindBefore: string | null;
  imageKindAfter: string | null;
  imageUrlBefore: string | null;
  imageUrlAfter: string | null;
  publicationBlockedReasonBefore: string | null;
  publicationBlockedReasonAfter: string | null;
  publicConforming: boolean;
  wouldPublish: boolean;
};

type RepairFailure = {
  slug: string;
  step: string;
  reason: string;
};

type RepairResult = {
  ok: boolean;
  dryRun: boolean;
  durationMs?: number;
  stoppedEarly?: boolean;
  openRouterOutage?: string | null;
  candidatesTotal?: number;
  processedCount: number;
  analyzedCount?: number;
  tooShortCount?: number;
  contentRepairedCount?: number;
  imageRepairedCount?: number;
  repairedCount: number;
  blockedCount: number;
  skippedCount?: number;
  failedCount?: number;
  failures?: RepairFailure[];
  reasons: Record<string, number>;
  details: RepairResultDetail[];
  error?: string;
};

// Au-dela de cette duree, le front abandonne l'attente et affiche une erreur
// claire au lieu de rester sur "Réparation en cours...".
const REPAIR_CLIENT_TIMEOUT_MS = 180_000;

export function RepairArticlesPanel() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [dryRun, setDryRun] = useState(true);
  const [limit, setLimit] = useState(10);
  const [category, setCategory] = useState("Sport");
  const [repairContent, setRepairContent] = useState(true);
  const [repairImages, setRepairImages] = useState(true);
  const [publishIfValid, setPublishIfValid] = useState(true);
  const [result, setResult] = useState<RepairResult | null>(null);

  const handleRunRepair = async () => {
    setLoading(true);
    setResult(null);
    const startedAt = Date.now();

    try {
      const response = await fetch("/api/admin/editorial/repair-existing", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dryRun,
          limit,
          category: category === "Tous" ? undefined : category,
          repairContent,
          repairImages,
          publishIfValid,
        }),
        signal: AbortSignal.timeout(REPAIR_CLIENT_TIMEOUT_MS),
      });

      const data = await response.json().catch(() => null);

      if (!data) {
        setResult({
          ok: false,
          dryRun,
          durationMs: Date.now() - startedAt,
          processedCount: 0,
          repairedCount: 0,
          blockedCount: 0,
          reasons: {},
          details: [],
          error: `Réponse invalide du serveur (HTTP ${response.status}).`,
        });
        return;
      }

      setResult(data);
      if (data.ok && !dryRun) {
        setTimeout(() => router.refresh(), 1500);
      }
    } catch (error) {
      const isTimeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      setResult({
        ok: false,
        dryRun,
        durationMs: Date.now() - startedAt,
        processedCount: 0,
        repairedCount: 0,
        blockedCount: 0,
        reasons: {},
        details: [],
        error: isTimeout
          ? `La réparation a dépassé ${Math.round(REPAIR_CLIENT_TIMEOUT_MS / 1000)} secondes et a été interrompue côté interface. Réduisez la limite d'articles puis relancez.`
          : error instanceof Error
            ? error.message
            : "Erreur de connexion.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mt-6 border border-neutral-200 bg-white p-4 sm:mt-8 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-neutral-950 sm:text-xl">
            Réparation des articles existants
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Analysez, enrichissez le contenu trop court et résolvez les images non conformes des articles de la base de données.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="touch-target w-full border border-neutral-950 sm:w-auto bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
        >
          Ouvrir l&apos;outil de réparation
        </button>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-4xl flex-col border border-neutral-200 bg-white shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
              <h3 className="text-lg font-bold text-neutral-950">Réparation automatique des articles</h3>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-neutral-500 hover:text-neutral-950"
              >
                ✕
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Form Settings */}
              <div className="grid gap-4 rounded border border-neutral-100 bg-neutral-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-neutral-700">Catégorie cible</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="border border-neutral-300 bg-white px-2 py-1.5 text-sm font-medium"
                  >
                    <option value="Tous">Toutes les catégories</option>
                    <option value="France">France</option>
                    <option value="International">International</option>
                    <option value="Tech">Tech</option>
                    <option value="Sport">Sport</option>
                    <option value="Politique">Politique</option>
                    <option value="Science">Science</option>
                    <option value="Culture">Culture</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-neutral-700">Limite d&apos;articles</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={limit}
                    onChange={(e) => setLimit(Number(e.target.value))}
                    className="border border-neutral-300 bg-white px-2 py-1.5 text-sm"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-neutral-700">Mode d&apos;exécution</label>
                  <label className="flex items-center gap-2 text-sm mt-1">
                    <input
                      type="checkbox"
                      checked={dryRun}
                      onChange={(e) => setDryRun(e.target.checked)}
                      className="h-4 w-4"
                    />
                    Dry Run (sans sauvegarder)
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={repairContent}
                      onChange={(e) => setRepairContent(e.target.checked)}
                      className="h-4 w-4"
                    />
                    Rallonger le contenu (&lt; 10k)
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={repairImages}
                      onChange={(e) => setRepairImages(e.target.checked)}
                      className="h-4 w-4"
                    />
                    Résoudre les images non conformes
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={publishIfValid}
                      onChange={(e) => setPublishIfValid(e.target.checked)}
                      className="h-4 w-4"
                    />
                    Publier si conforme
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="touch-target border border-neutral-300 px-4 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleRunRepair}
                  disabled={loading}
                  className="touch-target bg-neutral-950 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                >
                  {loading ? "Réparation en cours..." : dryRun ? "Lancer la simulation (Dry Run)" : "Lancer la réparation réelle 🚀"}
                </button>
              </div>

              {/* Error Alert */}
              {result && !result.ok && (
                <div className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  <p className="font-semibold">Une erreur s&apos;est produite :</p>
                  <p className="mt-1 font-mono text-xs">{result.error}</p>
                  {typeof result.durationMs === "number" && (
                    <p className="mt-1 text-xs text-red-600">Durée avant échec : {Math.round(result.durationMs / 1000)} s</p>
                  )}
                  <p className="mt-2 text-xs">Vous pouvez relancer la réparation avec une limite plus faible ou en Dry Run.</p>
                </div>
              )}

              {/* Results Summary */}
              {result && result.ok && (
                <div className="space-y-4">
                  {result.stoppedEarly && (
                    <div className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      Budget temps atteint : la réparation s&apos;est arrêtée proprement avant de traiter tous les candidats
                      ({result.processedCount} traités sur {result.candidatesTotal ?? "?"} non conformes). Relancez pour continuer.
                    </div>
                  )}
                  {result.openRouterOutage && (
                    <div className="rounded border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                      <strong>OpenRouter indisponible pendant la réparation :</strong> {result.openRouterOutage}
                    </div>
                  )}

                  <div className="grid gap-3 rounded border border-neutral-100 bg-neutral-50 p-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
                    <div className="text-center">
                      <p className="text-xs font-medium text-neutral-500">Analysés</p>
                      <p className="mt-1 text-2xl font-bold text-neutral-950">{result.analyzedCount ?? result.processedCount}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-medium text-neutral-500">Trop courts</p>
                      <p className="mt-1 text-2xl font-bold text-neutral-950">{result.tooShortCount ?? "—"}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-medium text-neutral-500">Réparés</p>
                      <p className="mt-1 text-2xl font-bold text-emerald-600">{result.repairedCount}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-medium text-neutral-500">Ignorés</p>
                      <p className="mt-1 text-2xl font-bold text-neutral-500">{result.skippedCount ?? 0}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-medium text-neutral-500">Échecs</p>
                      <p className="mt-1 text-2xl font-bold text-red-600">{result.failedCount ?? 0}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-medium text-neutral-500">Durée</p>
                      <p className="mt-1 text-2xl font-bold text-neutral-950">
                        {typeof result.durationMs === "number" ? `${Math.round(result.durationMs / 1000)} s` : "—"}
                      </p>
                    </div>
                  </div>

                  {/* Failure reasons */}
                  {(result.failures?.length ?? 0) > 0 && (
                    <div className="rounded border border-red-100 bg-red-50/50 p-3">
                      <p className="text-xs font-bold text-red-800">Raisons des échecs :</p>
                      <div className="mt-2 max-h-32 space-y-1 overflow-y-auto">
                        {result.failures!.map((failure, idx) => (
                          <p key={idx} className="text-xs text-red-700">
                            <span className="font-mono font-semibold">{failure.slug}</span>{" "}
                            <span className="rounded bg-red-100 px-1 py-0.5 text-[10px] uppercase">{failure.step}</span>{" "}
                            {failure.reason}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Details Table */}
                  <div className="overflow-x-auto border border-neutral-200">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-bold text-neutral-600">
                          <th className="p-3">Titre</th>
                          <th className="p-3">Longueur (Avant → Après)</th>
                          <th className="p-3">Image URL (Après)</th>
                          <th className="p-3">Image Kind</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Raison Blocage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {result.details.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-4 text-center text-neutral-500">
                              Aucun article non conforme trouvé dans cette catégorie.
                            </td>
                          </tr>
                        ) : (
                          result.details.map((detail, idx) => (
                            <tr key={idx} className="hover:bg-neutral-50">
                              <td className="p-3 font-medium text-neutral-950 max-w-[200px] truncate" title={detail.title}>
                                {detail.title}
                              </td>
                              <td className="p-3 font-mono text-xs">
                                {detail.contentLengthBefore.toLocaleString("fr-FR")} →{" "}
                                <span className={detail.contentLengthAfter >= 10000 ? "text-emerald-600 font-bold" : "text-amber-600"}>
                                  {detail.contentLengthAfter.toLocaleString("fr-FR")}
                                </span>
                              </td>
                              <td className="p-3 max-w-[200px] truncate text-xs text-neutral-600" title={detail.imageUrlAfter || ""}>
                                {detail.imageUrlAfter ? (
                                  <a href={detail.imageUrlAfter} target="_blank" rel="noopener noreferrer" className="text-neutral-950 underline">
                                    {detail.imageUrlAfter}
                                  </a>
                                ) : (
                                  <span className="text-red-500 font-semibold">Absente ❌</span>
                                )}
                              </td>
                              <td className="p-3 text-xs">
                                <span className={`px-1.5 py-0.5 rounded font-mono ${detail.imageKindAfter === "stock" || detail.imageKindAfter === "fallback" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                                  {detail.imageKindAfter || "n/a"}
                                </span>
                              </td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded text-xs font-semibold ${detail.status === "published" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-neutral-50 text-neutral-600 border border-neutral-200"}`}>
                                  {detail.status}
                                </span>
                              </td>
                              <td className="p-3">
                                {detail.publicationBlockedReasonAfter ? (
                                  <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700">
                                    {detail.publicationBlockedReasonAfter}
                                  </span>
                                ) : (
                                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">
                                    Prêt ✅
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-between border-t border-neutral-200 bg-neutral-50 px-5 py-4 text-xs text-neutral-500">
              <span>Règle stricte publique : longueur minimale 10 000 caractères, pas de fallback/stock.</span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="font-semibold text-neutral-700 hover:text-neutral-950"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
