"use client";

import { Fragment, useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, Loader2, RefreshCw, Save } from "lucide-react";
import { CATEGORY_REGISTRY } from "@bobo/categories";
import { cn } from "@/lib/utils";
import type { AdminCategory, CategoriesDashboard as Dashboard, CoverageStatus, ReviewItem } from "@/services/categories-admin.service";

const STATUS: Record<CoverageStatus, { label: string; className: string }> = {
  ok: { label: "À jour", className: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  late: { label: "En retard", className: "bg-amber-50 text-amber-900 ring-amber-300" },
  under: { label: "Sous-représentée", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  over: { label: "Surreprésentée", className: "bg-sky-50 text-sky-800 ring-sky-200" },
  no_news: { label: "Sans actualité", className: "bg-neutral-100 text-neutral-700 ring-neutral-200" },
  inactive: { label: "Inactive", className: "bg-neutral-100 text-neutral-500 ring-neutral-200" },
};

const FILTERS: Array<{ id: "all" | CoverageStatus | "errors"; label: string }> = [
  { id: "all", label: "Toutes" },
  { id: "late", label: "En retard" },
  { id: "under", label: "Sous-représentées" },
  { id: "over", label: "Surreprésentées" },
  { id: "no_news", label: "Sans actualité" },
  { id: "errors", label: "Avec erreurs" },
  { id: "inactive", label: "Inactives" },
];

const button = "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const fmt = (n: number) => n.toLocaleString("fr-FR");

function since(iso: string | null) {
  if (!iso) return "—";
  const t = Date.parse(iso.includes("T") ? iso : `${iso.replace(" ", "T")}Z`);
  if (!Number.isFinite(t)) return "—";
  const h = Math.round((Date.now() - t) / 3_600_000);
  if (h < 1) return "< 1 h";
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} j`;
}

export function CategoriesDashboard({ initial, review: initialReview }: { initial: Dashboard; review: ReviewItem[] }) {
  const [data, setData] = useState(initial);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [review, setReview] = useState(initialReview);

  const rows = useMemo(() => {
    const list = [...data.categories].sort((a, b) => a.order - b.order);
    if (filter === "all") return list;
    if (filter === "errors") return list.filter((c) => c.stats.blocked + c.stats.review > 0);
    return list.filter((c) => c.coverage?.status === filter);
  }, [data, filter]);

  const totals = useMemo(() => data.categories.reduce(
    (t, c) => ({ published: t.published + c.stats.published, today: t.today + c.stats.publishedToday, target: t.target + (c.active ? c.dailyTarget : 0), drafts: t.drafts + c.stats.drafts, errors: t.errors + c.stats.blocked + c.stats.review }),
    { published: 0, today: 0, target: 0, drafts: 0, errors: 0 },
  ), [data]);

  async function refresh() {
    setBusy("refresh");
    const res = await fetch("/api/admin/categories?refresh=1", { cache: "no-store" });
    const next = (await res.json().catch(() => null)) as Dashboard | null;
    if (next?.ok) setData(next);
    setMessage(next?.ok ? "Statistiques recalculées." : next?.error ?? "Actualisation impossible.");
    setBusy(null);
  }

  async function save(id: string, patch: Record<string, unknown>) {
    setBusy(id);
    setMessage(null);
    const res = await fetch(`/api/admin/categories/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (body.ok) {
      const next = (await (await fetch("/api/admin/categories", { cache: "no-store" })).json().catch(() => null)) as Dashboard | null;
      if (next?.ok) setData(next);
      setMessage("Réglages enregistrés.");
    } else setMessage(body.error ?? "Enregistrement impossible.");
    setBusy(null);
  }

  async function decide(item: ReviewItem, category: string) {
    setBusy(`review-${item.id}`);
    const res = await fetch(`/api/admin/categories/review/${item.id}`, { method: "POST", body: JSON.stringify({ category }) });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (body.ok) setReview((r) => r.filter((x) => x.id !== item.id));
    else setMessage(body.error ?? "Validation impossible.");
    setBusy(null);
  }

  if (!data.ok) {
    return <p className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Données indisponibles : {data.error}</p>;
  }

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Publiés", fmt(totals.published)],
          ["Aujourd’hui", `${totals.today} / ${totals.target}`],
          ["Brouillons", fmt(totals.drafts)],
          ["Erreurs", fmt(totals.errors)],
          ["Catégories actives", `${data.categories.filter((c) => c.active).length} / ${data.categories.length}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-neutral-200 bg-white p-3">
            <p className="text-xs font-medium text-neutral-500">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-neutral-950">{value}</p>
          </div>
        ))}
      </section>

      {data.priorities.length > 0 || data.redundant.length > 0 ? (
        <section className="rounded-xl border border-neutral-200 bg-white p-4 text-sm">
          {data.priorities.length > 0 ? (
            <p><span className="font-semibold">Priorités (actualité disponible) :</span> {data.priorities.map((id) => data.categories.find((c) => c.id === id)?.label ?? id).join(" · ")}</p>
          ) : null}
          {data.redundant.map((r) => (
            <p key={r.titles[0]} className="mt-2 text-neutral-700">
              <AlertTriangle className="mr-1 inline h-4 w-4 text-amber-600" aria-hidden />
              Sujet redondant ({data.categories.find((c) => c.id === r.category)?.label}) : {r.titles.join(" / ")}
            </p>
          ))}
          <p className="mt-2 text-xs text-neutral-500">Une catégorie en retard sans actualité pertinente n’est jamais comblée artificiellement.</p>
        </section>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} type="button" onClick={() => setFilter(f.id)} className={cn(button, "min-h-8 px-2.5 text-xs", filter === f.id ? "bg-neutral-900 text-white" : "bg-white text-neutral-700 ring-1 ring-neutral-200 hover:bg-neutral-50")}>
            {f.label}
          </button>
        ))}
        <button type="button" onClick={refresh} disabled={busy === "refresh"} className={cn(button, "ml-auto bg-white text-neutral-800 ring-1 ring-neutral-200 hover:bg-neutral-50")}>
          {busy === "refresh" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <RefreshCw className="h-4 w-4" aria-hidden />}
          Recalculer
        </button>
      </div>
      {message ? <p className="text-sm text-neutral-700" role="status">{message}</p> : null}

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-neutral-50 text-left text-xs font-semibold text-neutral-600">
            <tr>
              <th className="px-3 py-2">Catégorie</th>
              <th className="px-2 py-2 text-right">Publiés</th>
              <th className="px-2 py-2 text-right">Brouillons</th>
              <th className="px-2 py-2 text-right">Aujourd’hui</th>
              <th className="px-2 py-2 text-right">Programmés</th>
              <th className="px-2 py-2 text-right">Erreurs</th>
              <th className="px-2 py-2 text-right">Dernière</th>
              <th className="px-2 py-2 text-right">7 j · part</th>
              <th className="px-3 py-2">Statut</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <Fragment key={c.id}>
                <tr className="border-t border-neutral-100 hover:bg-neutral-50/60">
                  <td className="px-3 py-2">
                    <button type="button" onClick={() => setOpen(open === c.id ? null : c.id)} className="flex items-center gap-2 text-left font-semibold text-neutral-900" aria-expanded={open === c.id}>
                      {open === c.id ? <ChevronDown className="h-4 w-4" aria-hidden /> : <ChevronRight className="h-4 w-4" aria-hidden />}
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} aria-hidden />
                      {c.label}
                    </button>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmt(c.stats.published)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmt(c.stats.drafts)}</td>
                  <td className={cn("px-2 py-2 text-right tabular-nums", c.stats.publishedToday < (c.coverage?.expectedNow ?? 0) && "font-semibold text-amber-700")}>{c.stats.publishedToday} / {c.dailyTarget}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{c.stats.scheduled}</td>
                  <td className={cn("px-2 py-2 text-right tabular-nums", c.stats.blocked + c.stats.review > 0 && "font-semibold text-rose-700")}>{c.stats.blocked + c.stats.review}</td>
                  <td className="px-2 py-2 text-right tabular-nums text-neutral-600">{since(c.stats.lastPublishedAt)}</td>
                  <td className="px-2 py-2 text-right tabular-nums text-neutral-600">{c.stats.published7d} · {c.stats.share} %</td>
                  <td className="px-3 py-2">
                    {c.coverage ? <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1", STATUS[c.coverage.status].className)}>{STATUS[c.coverage.status].label}</span> : null}
                  </td>
                </tr>
                {open === c.id ? (
                  <tr className="border-t border-neutral-100 bg-neutral-50/50">
                    <td colSpan={9} className="px-4 py-4">
                      <CategoryEditor category={c} busy={busy === c.id} onSave={(patch) => save(c.id, patch)} />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-neutral-500">Statistiques préagrégées{data.computedAt ? ` (calcul : ${since(data.computedAt)})` : ""}. « Erreurs » = brouillons bloqués + classifications à valider.</p>

      {review.length > 0 ? (
        <section className="rounded-xl border border-amber-200 bg-white">
          <h2 className="border-b border-amber-100 px-4 py-3 text-sm font-semibold text-neutral-900">Classifications à valider ({review.length})</h2>
          <ul className="divide-y divide-neutral-100">
            {review.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-900">{item.title}</p>
                  <p className="text-xs text-neutral-500">Confiance {Math.round((item.category_confidence ?? 0) * 100)} % · {item.category_reason}</p>
                </div>
                <select
                  defaultValue={item.category}
                  disabled={busy === `review-${item.id}`}
                  onChange={(e) => decide(item, e.target.value)}
                  className="rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-sm"
                  aria-label={`Catégorie de « ${item.title} »`}
                >
                  {CATEGORY_REGISTRY.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
                <button type="button" onClick={() => decide(item, item.category)} disabled={busy === `review-${item.id}`} className={cn(button, "bg-neutral-900 text-white hover:bg-neutral-800")}>Valider</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function CategoryEditor({ category: c, busy, onSave }: { category: AdminCategory; busy: boolean; onSave: (patch: Record<string, unknown>) => void }) {
  const [target, setTarget] = useState(String(c.dailyTarget));
  const [order, setOrder] = useState(String(c.order));
  const [active, setActive] = useState(c.active);
  const [rules, setRules] = useState(c.extraKeywords.join(", "));
  const [subs, setSubs] = useState(c.subcategoriesDetail.map((s) => `${s.label} : ${s.keywords.join(", ")}`).join("\n"));

  function submit() {
    const patch: Record<string, unknown> = { dailyTarget: Number(target), order: Number(order), active, extraKeywords: rules.split(",").map((k) => k.trim()).filter(Boolean) };
    const parsed = subs.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
      const [label, kws = ""] = line.split(":");
      const name = label.trim();
      return { id: name, label: name, keywords: kws.split(",").map((k) => k.trim()).filter(Boolean) };
    });
    const current = c.subcategoriesDetail.map((s) => `${s.label} : ${s.keywords.join(", ")}`).join("\n");
    if (subs.trim() !== current.trim()) patch.subcategories = parsed;
    onSave(patch);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="space-y-3">
        <p className="text-sm text-neutral-700">{c.description}</p>
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-xs font-semibold text-neutral-700">
            Objectif / jour
            <input type="number" min={0} max={50} value={target} onChange={(e) => setTarget(e.target.value)} className="w-24 rounded-lg border border-neutral-300 px-2 py-1.5 text-sm" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-neutral-700">
            Ordre
            <input type="number" min={1} max={99} value={order} onChange={(e) => setOrder(e.target.value)} className="w-20 rounded-lg border border-neutral-300 px-2 py-1.5 text-sm" />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-neutral-800">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4" />
            Active
          </label>
        </div>
        <p className="text-xs text-neutral-500">
          Slug <code>/{c.slug}</code> · Hashtags {c.hashtags.join(" ")} · {c.stats.candidates} sujet(s) candidat(s) sur 24 h
        </p>
        <details className="text-xs text-neutral-600">
          <summary className="cursor-pointer font-semibold">Règles du registre ({c.keywords.length})</summary>
          <p className="mt-1 leading-5">{c.keywords.join(", ")}</p>
          {c.aliases.length ? <p className="mt-1">Alias historiques : {c.aliases.join(", ")}</p> : null}
        </details>
      </div>
      <div className="space-y-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-neutral-700">
          Règles supplémentaires (mots-clés séparés par des virgules)
          <input value={rules} onChange={(e) => setRules(e.target.value)} placeholder="ex. bercy, cac 40" className="rounded-lg border border-neutral-300 px-2 py-1.5 text-sm font-normal" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-neutral-700">
          Sous-catégories (une par ligne : « Nom : mot-clé, mot-clé »)
          <textarea value={subs} onChange={(e) => setSubs(e.target.value)} rows={Math.min(8, Math.max(3, c.subcategoriesDetail.length + 1))} className="rounded-lg border border-neutral-300 px-2 py-1.5 font-mono text-xs font-normal" />
        </label>
        <button type="button" onClick={submit} disabled={busy} className={cn(button, "bg-neutral-900 text-white hover:bg-neutral-800")}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
          Enregistrer
        </button>
      </div>
    </div>
  );
}
