"use client";

import { useCallback, useEffect, useState } from "react";

type Blocker = { code: string; label: string; count: number };
type Funnel = {
  rawItems: number; clusters: number; drafts: number; published: number; rejected: number; blocked: number;
  conversion: { draftsPerRawItem: number; publishedPerDraft: number };
  blockers: Blocker[];
  queryError?: string;
};
type FunnelResponse = { ok: boolean; error?: string; business?: Funnel; technical?: Array<{ agent: string; last_at: string; errors: number }> };
type Incident = { key: string; severity: "warning" | "critical"; title: string; detail: string; status: string; last_seen: string; occurrences: number; last_notify_error?: string | null };
type SupervisorResponse = { ok: boolean; error?: string; incidents?: Incident[]; notificationsConfigured?: boolean; health?: { heartbeatAgeMinutes: number | null; healthy: boolean } };
type Subject = { id: string | number; title: string; category: string; format: string; sourcing: string; requiresHuman: string | null };
type ConferenceResponse = { ok: boolean; error?: string; formats?: Record<string, string>; subjects?: Subject[]; rejected?: Array<{ title: string; reason: string }> };

const AGENT_LABELS: Record<string, string> = { veille: "Veille RSS", redaction: "Rédaction", relecture: "Relecture", medias: "Médias", publication: "Publication" };

function minutesAgo(iso?: string | null) {
  if (!iso) return "jamais";
  const minutes = Math.round((Date.now() - Date.parse(iso.includes("T") ? iso : `${iso.replace(" ", "T")}Z`)) / 60_000);
  return minutes < 60 ? `il y a ${minutes} min` : `il y a ${Math.round(minutes / 60)} h`;
}

/**
 * Santé éditoriale : succès métier (publications réelles) séparé de l'état
 * technique des agents, causes de blocage, incidents et plan du jour.
 */
export function EditorialHealthPanel() {
  const [funnel, setFunnel] = useState<FunnelResponse | null>(null);
  const [supervisor, setSupervisor] = useState<SupervisorResponse | null>(null);
  const [conference, setConference] = useState<ConferenceResponse | null>(null);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    const read = async <T,>(url: string): Promise<T> => {
      try { return (await (await fetch(url, { cache: "no-store" })).json()) as T; } catch { return { ok: false, error: "Worker injoignable" } as T; }
    };
    const [f, s, c] = await Promise.all([
      read<FunnelResponse>("/api/admin/pipeline/funnel"),
      read<SupervisorResponse>("/api/admin/supervisor"),
      read<ConferenceResponse>("/api/admin/editorial/conference"),
    ]);
    setFunnel(f); setSupervisor(s); setConference(c);
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  const runSupervisor = async () => {
    setRunning(true);
    try { await fetch("/api/admin/supervisor", { method: "POST" }); await load(); } finally { setRunning(false); }
  };

  const business = funnel?.business;
  const open = (supervisor?.incidents ?? []).filter((incident) => incident.status === "open");

  return (
    <section className="mt-6 min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5" aria-labelledby="editorial-health-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="editorial-health-title" className="text-lg font-semibold text-neutral-950 sm:text-xl">Santé de la rédaction automatisée</h2>
          <p className="mt-1 text-xs text-neutral-500">Dernières 24 h · un agent « actif » ne suffit pas : seul compte ce qui est publié.</p>
        </div>
        <button type="button" onClick={runSupervisor} disabled={running} className="touch-target inline-flex min-h-11 items-center rounded-lg border border-[var(--bn-line)] px-3 text-sm font-semibold text-[var(--bn-navy)] disabled:opacity-60">
          {running ? "Vérification…" : "Vérifier maintenant"}
        </button>
      </div>

      {open.length ? (
        <ul className="mt-4 space-y-2" aria-label="Incidents ouverts">
          {open.map((incident) => (
            <li key={incident.key} className={`rounded-lg border p-3 text-sm ${incident.severity === "critical" ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
              <p className="font-semibold">{incident.severity === "critical" ? "Critique" : "Alerte"} · {incident.title}</p>
              <p className="mt-1 break-words">{incident.detail}</p>
              <p className="mt-1 text-xs opacity-80">Vu {incident.occurrences} fois · {minutesAgo(incident.last_seen)}{incident.last_notify_error ? ` · e-mail non envoyé : ${incident.last_notify_error}` : ""}</p>
            </li>
          ))}
        </ul>
      ) : supervisor?.ok ? <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">Aucun incident ouvert.</p> : null}
      {supervisor?.ok && !supervisor.notificationsConfigured ? (
        <p className="mt-2 text-sm text-amber-800">Alertes e-mail non configurées : renseigner RESEND_API_KEY et ALERT_EMAIL_TO sur le worker.</p>
      ) : null}

      {business ? (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Sujets RSS", business.rawItems],
              ["Brouillons", business.drafts],
              ["Publiés", business.published],
              ["Refusés (relecture)", business.rejected],
              ["Bloqués avant relecture", business.blocked],
              ["Brouillon → publié", `${business.conversion.publishedPerDraft} %`],
            ].map(([label, value]) => (
              <div key={String(label)} className="min-w-0 rounded-lg bg-[var(--bn-surface)] p-3">
                <dt className="break-words text-xs font-medium text-neutral-600">{label}</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-neutral-950">{value}</dd>
              </div>
            ))}
          </dl>
          {business.queryError ? <p className="mt-2 text-sm text-red-700">Lecture partielle : {business.queryError}</p> : null}
          <h3 className="mt-5 text-sm font-semibold text-neutral-950">Causes de blocage</h3>
          {business.blockers.length ? (
            <ul className="mt-2 divide-y divide-[var(--bn-line)] text-sm">
              {business.blockers.map((blocker) => (
                <li key={blocker.code} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 break-words text-neutral-700">{blocker.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{blocker.count}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-neutral-600">Aucun brouillon bloqué.</p>}
        </>
      ) : funnel ? <p className="mt-4 text-sm text-red-700">Entonnoir indisponible : {funnel.error ?? "erreur"}</p> : null}

      {funnel?.technical?.length ? (
        <>
          <h3 className="mt-5 text-sm font-semibold text-neutral-950">État technique des agents</h3>
          <ul className="mt-2 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {funnel.technical.map((agent) => (
              <li key={agent.agent} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-[var(--bn-line)] px-3 py-2">
                <span className="min-w-0 truncate">{AGENT_LABELS[agent.agent] ?? agent.agent}</span>
                <span className={`shrink-0 text-xs ${agent.errors ? "text-red-700" : "text-neutral-500"}`}>{minutesAgo(agent.last_at)}{agent.errors ? ` · ${agent.errors} erreur(s)` : ""}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {conference?.subjects?.length ? (
        <details className="mt-5">
          <summary className="min-h-11 cursor-pointer text-sm font-semibold text-neutral-950">Conférence de rédaction du jour ({conference.subjects.length} sujets)</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs text-neutral-500"><tr><th className="py-2 pr-3 font-medium">Sujet</th><th className="py-2 pr-3 font-medium">Format</th><th className="py-2 pr-3 font-medium">Sources</th><th className="py-2 font-medium">Statut</th></tr></thead>
              <tbody className="divide-y divide-[var(--bn-line)]">
                {conference.subjects.map((subject) => (
                  <tr key={subject.id}>
                    <td className="py-2 pr-3 align-top"><span className="block break-words font-medium">{subject.title}</span><span className="text-xs text-neutral-500">{subject.category}</span></td>
                    <td className="py-2 pr-3 align-top">{conference.formats?.[subject.format] ?? subject.format}</td>
                    <td className="py-2 pr-3 align-top">{subject.sourcing}</td>
                    <td className="py-2 align-top">{subject.requiresHuman ? <span className="text-amber-800">{subject.requiresHuman}</span> : <span className="text-emerald-800">Rédaction automatique possible</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
    </section>
  );
}
