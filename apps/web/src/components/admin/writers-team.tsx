"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { WritersManager, type Writer } from "@/components/admin/editorial-desk";
import { cn } from "@/lib/utils";
import type { WriterStats } from "@/services/insights.service";

const fmt = (value: number) => value.toLocaleString("fr-FR");
const date = (value: string | null) => (value ? new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—");

/** Équipe de rédaction : création des comptes et statistiques de lecture par rédacteur. */
export function WritersTeam() {
  const [days, setDays] = useState(30);
  const [writers, setWriters] = useState<Writer[] | null>(null);
  const [stats, setStats] = useState<WriterStats[] | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async (period: number) => {
    const [team, figures] = await Promise.all([
      fetch("/api/admin/writers", { cache: "no-store" }).then((response) => response.json()).catch(() => ({})),
      fetch(`/api/admin/writers/stats?days=${period}`, { cache: "no-store" }).then((response) => response.json()).catch(() => ({})),
    ]);
    setWriters((team as { writers?: Writer[] }).writers ?? []);
    setStats((figures as { writers?: WriterStats[] }).writers ?? []);
    if ((figures as { error?: string }).error) setNotice({ tone: "error", text: (figures as { error: string }).error });
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(days), 0);
    return () => window.clearTimeout(timer);
  }, [days, load]);

  const totals = (stats ?? []).reduce((sum, writer) => ({ published: sum.published + writer.publishedPeriod, views: sum.views + writer.viewsPeriod, pending: sum.pending + writer.pending }), { published: 0, views: 0, pending: 0 });

  return (
    <div className="grid gap-6">
      {notice ? <p role="alert" className={cn("rounded-lg border px-3 py-2 text-sm", notice.tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800")}>{notice.text}</p> : null}

      <section className="grid gap-4 rounded-xl border border-neutral-200 bg-white p-4" aria-labelledby="writers-stats-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="writers-stats-title" className="text-lg font-bold text-neutral-950">Statistiques des rédacteurs</h2>
          <div className="inline-flex rounded-lg border border-neutral-200 p-1" role="group" aria-label="Période">
            {[7, 30, 90].map((value) => (
              <button key={value} type="button" onClick={() => setDays(value)} aria-pressed={days === value} className={cn("rounded-md px-3 py-1.5 text-sm font-semibold", days === value ? "bg-[#0b2f8a] text-white" : "text-neutral-700 hover:bg-neutral-50")}>{value} jours</button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Tile label={`Articles publiés (${days} j)`} value={totals.published} />
          <Tile label={`Pages vues (${days} j)`} value={totals.views} />
          <Tile label="En attente de relecture" value={totals.pending} />
        </div>
        {stats === null ? (
          <p className="inline-flex items-center gap-2 text-sm text-neutral-500"><Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> Chargement…</p>
        ) : stats.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs uppercase tracking-wide text-neutral-500">
                  <th className="py-2 pr-3 font-semibold">Rédacteur</th>
                  <th className="py-2 pr-3 text-right font-semibold">Publiés ({days} j)</th>
                  <th className="py-2 pr-3 text-right font-semibold">Vues ({days} j)</th>
                  <th className="py-2 pr-3 text-right font-semibold">Vues / article</th>
                  <th className="py-2 pr-3 font-semibold">Article le plus lu</th>
                  <th className="py-2 font-semibold">Dernière publication</th>
                </tr>
              </thead>
              <tbody>
                {stats.map((writer) => (
                  <tr key={writer.id} className={cn("border-b border-neutral-100 align-top", !writer.active && "opacity-60")}>
                    <td className="py-2.5 pr-3"><strong className="text-neutral-950">{writer.name}</strong>{!writer.active ? <span className="ml-2 text-xs text-neutral-500">(désactivé)</span> : null}<br /><span className="text-xs text-neutral-500">{writer.publishedTotal} publié(s) au total · {writer.pending} en relecture</span></td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{fmt(writer.publishedPeriod)}</td>
                    <td className="py-2.5 pr-3 text-right font-semibold tabular-nums text-[#0b2f8a]">{fmt(writer.viewsPeriod)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{fmt(writer.viewsPerArticle)}</td>
                    <td className="max-w-[260px] py-2.5 pr-3">{writer.bestArticle ? <a href={`/articles/${writer.bestArticle.slug}`} target="_blank" rel="noopener" className="line-clamp-2 text-blue-700 hover:underline">{writer.bestArticle.title}</a> : <span className="text-neutral-400">—</span>}{writer.bestArticle ? <span className="text-xs text-neutral-500">{fmt(writer.bestArticle.views)} vues</span> : null}</td>
                    <td className="py-2.5 text-neutral-700">{date(writer.lastPublishedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-neutral-500">Aucun rédacteur pour l’instant : créez le premier compte ci-dessous.</p>}
        <p className="text-xs text-neutral-500">Vues mesurées sur les articles publiés par chaque rédacteur depuis son espace. Mesure anonyme, soumise au consentement des lecteurs.</p>
      </section>

      <WritersManager writers={writers} onChange={() => load(days)} onNotice={setNotice} />
    </div>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-neutral-200 p-3">
      <p className="text-xs font-semibold text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-neutral-950">{fmt(value)}</p>
    </div>
  );
}
