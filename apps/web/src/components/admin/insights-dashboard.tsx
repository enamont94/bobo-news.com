"use client";

import { useCallback, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Check, CheckCheck, Loader2, Minus, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { InsightRecommendation, InsightReport, InsightsMetrics, RecommendationAction, Trend } from "@/services/insights.service";

type Data = { metrics: InsightsMetrics | null; report: InsightReport | null; history: InsightRecommendation[]; error?: string };

const CATEGORY_LABELS: Record<string, string> = { france: "France", international: "International", politique: "Politique", tech: "Tech", sport: "Sport", science: "Science", culture: "Culture" };
const buttonClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

const fmt = (value: number) => value.toLocaleString("fr-FR");

/** Libellé de l'action automatique, en clair. */
export function describeAction(action: RecommendationAction) {
  switch (action.type) {
    case "update_article_seo":
      return `Nouveau titre de partage pour /articles/${action.slug} : « ${action.seoTitle} »`;
    case "generate_article":
      return `Rédiger un nouvel article dans la rubrique ${CATEGORY_LABELS[action.category] ?? action.category} (relu avant publication).`;
    case "publish_ready_drafts":
      return "Publier les brouillons déjà relus et prêts, dans la limite du rythme quotidien.";
  }
}

export function InsightsDashboard({ initial, initialDays }: { initial: Data; initialDays: number }) {
  const [days, setDays] = useState(initialDays);
  const [data, setData] = useState<Data>(initial);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(initial.error ? { tone: "error", text: initial.error } : null);

  const load = useCallback(async (period: number) => {
    setLoading(true);
    const response = await fetch(`/api/admin/insights?days=${period}`, { cache: "no-store" }).catch(() => null);
    const payload = (await response?.json().catch(() => null)) as Data | null;
    if (payload) setData(payload);
    if (!response?.ok) setNotice({ tone: "error", text: payload?.error ?? "Indicateurs indisponibles." });
    setLoading(false);
  }, []);

  async function analyze() {
    setAnalyzing(true);
    setNotice(null);
    try {
      const response = await fetch("/api/admin/insights/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ days }) });
      const payload = (await response.json().catch(() => ({}))) as { report?: InsightReport; error?: string };
      if (!response.ok || !payload.report) throw new Error(payload.error ?? "Analyse impossible pour le moment.");
      setData((current) => ({ ...current, report: payload.report! }));
      setNotice({ tone: "success", text: "Analyse terminée. Choisissez les recommandations à appliquer." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Analyse impossible." });
    } finally {
      setAnalyzing(false);
    }
  }

  async function decide(recommendation: InsightRecommendation, decision: "apply" | "dismiss" | "done") {
    setBusy(recommendation.id);
    try {
      const response = await fetch(`/api/admin/insights/recommendations/${recommendation.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision }) });
      const payload = (await response.json().catch(() => ({}))) as { recommendation?: InsightRecommendation; error?: string };
      if (payload.recommendation) {
        setData((current) => current.report ? { ...current, report: { ...current.report, recommendations: current.report.recommendations.map((item) => (item.id === recommendation.id ? payload.recommendation! : item)) } } : current);
      }
      if (!response.ok) setNotice({ tone: "error", text: payload.error ?? "Action impossible." });
      else if (decision === "apply") setNotice({ tone: "success", text: payload.recommendation?.result ?? "Recommandation appliquée." });
      return response.ok;
    } finally {
      setBusy(null);
    }
  }

  async function applyAll() {
    const pending = data.report?.recommendations.filter((item) => item.status === "pending" && item.action) ?? [];
    if (!pending.length || !window.confirm(`Appliquer les ${pending.length} recommandation(s) automatiques ?`)) return;
    let applied = 0;
    for (const item of pending) if (await decide(item, "apply")) applied++;
    setNotice({ tone: applied === pending.length ? "success" : "error", text: `${applied} sur ${pending.length} recommandation(s) appliquée(s).` });
  }

  const metrics = data.metrics;
  const report = data.report;
  const pendingActions = report?.recommendations.filter((item) => item.status === "pending" && item.action).length ?? 0;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-neutral-200 bg-white p-1" role="group" aria-label="Période">
          {[7, 30, 90].map((value) => (
            <button key={value} type="button" onClick={() => { setDays(value); void load(value); }} aria-pressed={days === value} className={cn("rounded-md px-3 py-1.5 text-sm font-semibold", days === value ? "bg-[#0b2f8a] text-white" : "text-neutral-700 hover:bg-neutral-50")}>
              {value} jours
            </button>
          ))}
        </div>
        {loading ? <span className="inline-flex items-center gap-2 text-sm text-neutral-500"><Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> Mise à jour…</span> : null}
      </div>

      {notice ? <p role={notice.tone === "error" ? "alert" : "status"} className={cn("rounded-lg border px-3 py-2 text-sm", notice.tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800")}>{notice.text}</p> : null}

      {metrics ? (
        <>
          <section aria-label="Indicateurs clés" className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            <Kpi label="Pages vues" trend={metrics.kpis.pageViews} />
            <Kpi label="Visites" trend={metrics.kpis.sessions} />
            <Kpi label="Visiteurs (consentis)" trend={metrics.kpis.visitors} />
            <Kpi label="Articles publiés" trend={metrics.kpis.articlesPublished} />
            <Kpi label="Vues par article" trend={metrics.kpis.viewsPerArticle} />
            <Kpi label="Écoutes podcast" trend={metrics.kpis.podcastPlays} hint="Total depuis le lancement" />
          </section>

          <div className="grid gap-5 xl:grid-cols-2">
            <Panel title="Pages vues par jour">
              <DailyBars daily={metrics.daily} />
            </Panel>
            <Panel title="Rubriques">
              <CategoryBars categories={metrics.categories} />
            </Panel>
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <Panel title="Articles les plus lus" className="xl:col-span-2">
              {metrics.topArticles.length ? (
                <ol className="grid gap-2">
                  {metrics.topArticles.map((article, index) => (
                    <li key={article.slug} className="flex items-baseline justify-between gap-3 border-b border-neutral-100 pb-2 text-sm last:border-0">
                      <span className="min-w-0"><span className="mr-2 font-semibold text-neutral-400">{index + 1}.</span><a href={`/articles/${article.slug}`} target="_blank" rel="noopener" className="font-medium text-neutral-900 hover:text-blue-700 hover:underline">{article.title}</a></span>
                      <span className="shrink-0 font-semibold tabular-nums text-neutral-700">{fmt(article.views)}</span>
                    </li>
                  ))}
                </ol>
              ) : <Empty text="Pas encore de lecture mesurée sur cette période." />}
            </Panel>
            <Panel title="Provenance et appareils">
              <ShareList rows={metrics.sources.map((row) => ({ label: row.source, value: row.visits }))} empty="Aucune visite mesurée." />
              <div className="mt-4 border-t border-neutral-100 pt-4">
                <ShareList rows={metrics.devices.map((row) => ({ label: deviceLabel(row.device), value: row.views }))} empty="" />
              </div>
            </Panel>
          </div>
        </>
      ) : null}

      <section className="grid gap-4 rounded-xl border border-blue-100 bg-gradient-to-b from-blue-50/70 to-white p-4 sm:p-5" aria-labelledby="ai-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="ai-title" className="inline-flex items-center gap-2 text-lg font-bold text-[#0b2f8a]"><Sparkles aria-hidden="true" className="h-5 w-5" /> Analyse et recommandations</h2>
            <p className="mt-1 text-sm text-neutral-600">L’IA lit tous les indicateurs ci-dessus et propose des actions. Rien n’est appliqué sans votre « Oui ».</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingActions > 1 ? <button type="button" onClick={applyAll} disabled={Boolean(busy) || analyzing} className={cn(buttonClass, "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100")}><CheckCheck aria-hidden="true" className="h-4 w-4" /> Tout appliquer ({pendingActions})</button> : null}
            <button type="button" onClick={analyze} disabled={analyzing} className={cn(buttonClass, "bg-[#0b2f8a] text-white hover:bg-blue-700")}>
              {analyzing ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Sparkles aria-hidden="true" className="h-4 w-4" />}
              {analyzing ? "Analyse en cours (jusqu’à 1 min)…" : report ? "Nouvelle analyse" : "Lancer l’analyse"}
            </button>
          </div>
        </div>

        {report ? (
          <>
            <div className="rounded-lg border border-neutral-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Analyse du {new Date(report.createdAt).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })} · {report.periodDays} jours · {report.source}</p>
              <p className="mt-2 leading-7 text-neutral-900">{report.summary}</p>
              {report.highlights.length ? <ul className="mt-3 grid gap-1.5 text-sm text-neutral-700">{report.highlights.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />{item}</li>)}</ul> : null}
            </div>
            {report.recommendations.length ? (
              <ol className="grid gap-3">
                {report.recommendations.map((item) => <RecommendationCard key={item.id} item={item} busy={busy === item.id} onDecide={(decision) => void decide(item, decision)} />)}
              </ol>
            ) : <Empty text="Aucune recommandation : les indicateurs ne montrent rien à corriger pour l’instant." />}
          </>
        ) : !analyzing ? <Empty text="Aucune analyse pour l’instant. Lancez-en une : elle prend moins d’une minute." /> : null}
      </section>

      {data.history.length ? (
        <Panel title="Décisions récentes">
          <ul className="grid gap-2 text-sm">
            {data.history.map((item) => (
              <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-neutral-100 pb-2 last:border-0">
                <span className="text-neutral-900">{item.title}</span>
                <span className="text-xs text-neutral-500"><StatusLabel status={item.status} />{item.decidedAt ? ` · ${new Date(item.decidedAt).toLocaleDateString("fr-FR")}` : ""}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}

function RecommendationCard({ item, busy, onDecide }: { item: InsightRecommendation; busy: boolean; onDecide: (decision: "apply" | "dismiss" | "done") => void }) {
  const decided = item.status !== "pending";
  return (
    <li className={cn("grid gap-3 rounded-lg border bg-white p-4", decided ? "border-neutral-200 opacity-80" : "border-blue-200")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-semibold text-neutral-950">{item.title}</h3>
        <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", item.impact === "fort" ? "bg-blue-600 text-white" : item.impact === "moyen" ? "bg-blue-50 text-[#0b2f8a]" : "bg-neutral-100 text-neutral-700")}>Impact {item.impact}</span>
      </div>
      <p className="text-sm leading-6 text-neutral-700">{item.rationale}</p>
      <p className={cn("rounded-md px-3 py-2 text-sm", item.action ? "bg-blue-50 text-[#0b2f8a]" : "bg-neutral-50 text-neutral-600")}>
        {item.action ? <><strong>Si vous dites oui :</strong> {describeAction(item.action)}</> : "Conseil à appliquer vous-même (pas d’action automatique)."}
      </p>
      {decided ? (
        <p className="text-sm"><StatusLabel status={item.status} />{item.result ? <span className="text-neutral-600"> — {item.result}</span> : null}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-neutral-800">{item.action ? "Appliquer cette recommandation ?" : "L’avez-vous appliqué ?"}</span>
          <button type="button" disabled={busy} onClick={() => onDecide(item.action ? "apply" : "done")} className={cn(buttonClass, "bg-emerald-600 text-white hover:bg-emerald-700")}>
            {busy ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Check aria-hidden="true" className="h-4 w-4" />} Oui
          </button>
          <button type="button" disabled={busy} onClick={() => onDecide("dismiss")} className={cn(buttonClass, "border border-neutral-300 text-neutral-800 hover:bg-neutral-50")}>
            <X aria-hidden="true" className="h-4 w-4" /> Non
          </button>
        </div>
      )}
    </li>
  );
}

function StatusLabel({ status }: { status: InsightRecommendation["status"] }) {
  const labels: Record<InsightRecommendation["status"], [string, string]> = {
    pending: ["En attente", "text-neutral-600"],
    applying: ["Application en cours…", "text-blue-700"],
    applied: ["✓ Appliquée", "text-emerald-700"],
    done: ["✓ Faite à la main", "text-emerald-700"],
    dismissed: ["Refusée", "text-neutral-500"],
    failed: ["⚠ Échec", "text-red-700"],
  };
  const [label, color] = labels[status];
  return <span className={cn("font-semibold", color)}>{label}</span>;
}

function Kpi({ label, trend, hint }: { label: string; trend: Trend; hint?: string }) {
  const change = trend.previous ? Math.round(((trend.value - trend.previous) / trend.previous) * 100) : null;
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-3" title={hint}>
      <p className="text-xs font-semibold text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-neutral-950">{fmt(trend.value)}</p>
      {change !== null ? (
        <p className={cn("mt-1 inline-flex items-center gap-1 text-xs font-semibold", change > 0 ? "text-emerald-700" : change < 0 ? "text-red-700" : "text-neutral-500")}>
          {change > 0 ? <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" /> : change < 0 ? <ArrowDownRight aria-hidden="true" className="h-3.5 w-3.5" /> : <Minus aria-hidden="true" className="h-3.5 w-3.5" />}
          {change > 0 ? "+" : ""}{change} % <span className="font-normal text-neutral-500">vs période précédente</span>
        </p>
      ) : <p className="mt-1 text-xs text-neutral-500">{hint ?? "Pas de période de comparaison"}</p>}
    </div>
  );
}

function Panel({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-neutral-200 bg-white p-4", className)}>
      <h2 className="mb-3 text-sm font-bold text-neutral-900">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-lg border border-dashed border-neutral-200 px-3 py-6 text-center text-sm text-neutral-500">{text}</p>;
}

/** Barres verticales d'une seule teinte (grandeur), info-bulle au survol. */
function DailyBars({ daily }: { daily: Array<{ day: string; views: number }> }) {
  if (!daily.length) return <Empty text="Pas encore de visite mesurée sur cette période." />;
  const max = Math.max(...daily.map((item) => item.views), 1);
  return (
    <figure>
      <div className="flex h-40 items-end gap-[2px] border-b border-neutral-200" role="img" aria-label={`Pages vues par jour, maximum ${fmt(max)}`}>
        {daily.map((item) => {
          const label = `${new Date(`${item.day}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} : ${fmt(item.views)} pages vues`;
          return (
            <div key={item.day} className="group relative flex h-full flex-1 items-end" title={label}>
              <div className="w-full rounded-t-[4px] bg-blue-600 transition-colors group-hover:bg-[#0b2f8a]" style={{ height: `${Math.max(2, (item.views / max) * 100)}%` }} />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-neutral-900 px-2 py-1 text-xs text-white group-hover:block">{label}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="mt-1 flex justify-between text-xs text-neutral-500">
        <span>{new Date(`${daily[0].day}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
        <span>max {fmt(max)} / jour</span>
        <span>{new Date(`${daily[daily.length - 1].day}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
      </figcaption>
    </figure>
  );
}

function CategoryBars({ categories }: { categories: InsightsMetrics["categories"] }) {
  const max = Math.max(...categories.map((item) => item.views), 1);
  return (
    <table className="w-full text-sm">
      <thead className="sr-only"><tr><th>Rubrique</th><th>Pages vues</th><th>Articles</th><th>Vues par article</th></tr></thead>
      <tbody>
        {[...categories].sort((a, b) => b.views - a.views).map((item) => (
          <tr key={item.category} title={`${item.label} : ${fmt(item.views)} vues, ${item.articles} article(s), ${fmt(item.viewsPerArticle)} vues par article`}>
            <td className="w-28 py-1.5 pr-2 font-medium text-neutral-900">{item.label}</td>
            <td className="py-1.5">
              <div className="h-3 w-full rounded-full bg-neutral-100"><div className="h-3 rounded-full bg-blue-600" style={{ width: `${Math.max(item.views ? 2 : 0, (item.views / max) * 100)}%` }} /></div>
            </td>
            <td className="w-36 py-1.5 pl-3 text-right text-xs tabular-nums text-neutral-600">{fmt(item.views)} vues · {item.articles} art.</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ShareList({ rows, empty }: { rows: Array<{ label: string; value: number }>; empty: string }) {
  if (!rows.length) return empty ? <Empty text={empty} /> : null;
  const total = rows.reduce((sum, row) => sum + row.value, 0) || 1;
  return (
    <ul className="grid gap-1.5 text-sm">
      {rows.map((row) => (
        <li key={row.label} className="flex items-baseline justify-between gap-2">
          <span className="truncate text-neutral-800">{row.label}</span>
          <span className="shrink-0 tabular-nums text-neutral-600">{Math.round((row.value / total) * 100)} %</span>
        </li>
      ))}
    </ul>
  );
}

function deviceLabel(value: string) {
  return ({ mobile: "Mobile", desktop: "Ordinateur", tablet: "Tablette" } as Record<string, string>)[value] ?? (value === "inconnu" ? "Appareil inconnu" : value);
}
