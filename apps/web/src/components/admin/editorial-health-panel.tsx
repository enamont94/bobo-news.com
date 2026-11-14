"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Blocker = { code: string; label: string; count: number };
type Funnel = {
  rawItems: number; clusters: number; drafts: number; published: number; rejected: number; blocked: number;
  conversion: { draftsPerRawItem: number; publishedPerDraft: number };
  blockers: Blocker[];
  queryError?: string;
};
type FunnelResponse = { ok: boolean; error?: string; business?: Funnel; technical?: Array<{ agent: string; last_at: string; errors: number }> };
type Incident = { key: string; severity: "warning" | "critical"; title: string; detail: string; status: string; last_seen: string; occurrences: number };
type SupervisorResponse = { ok: boolean; error?: string; incidents?: Incident[]; health?: { heartbeatAgeMinutes: number | null; healthy: boolean } };
type Subject = { id: string | number; title: string; category: string; format: string; sourcing: string; requiresHuman: string | null };
type ConferenceResponse = { ok: boolean; error?: string; formats?: Record<string, string>; subjects?: Subject[] };

const AGENT_LABELS: Record<string, string> = { veille: "Veille RSS", redaction: "Rédaction", relecture: "Relecture", medias: "Médias", publication: "Publication" };

/** Que faire pour chaque cause de blocage (texte court, orienté action). */
const BLOCKER_ACTIONS: Record<string, { text: string; href?: string }> = {
  SENSITIVE_REQUIRES_HUMAN: { text: "Relire et valider les sujets sensibles", href: "/admin/articles?status=draft" },
  CONTENT_TOO_SHORT: { text: "Compléter les textes trop courts", href: "/admin/articles?status=draft" },
  MISSING_IMAGE: { text: "Recherche d'image en cours (automatique)" },
  PHOTO_RIGHTS_OR_HD_UNVERIFIED: { text: "Vérification des droits photo en cours (automatique)" },
  DUPLICATE_RECENT: { text: "Doublons écartés automatiquement" },
  STALE_SOURCES: { text: "Sujets trop anciens, ignorés automatiquement" },
  INVALID_CATEGORY: { text: "Corriger la rubrique", href: "/admin/articles?status=draft" },
};

function minutesAgo(iso?: string | null) {
  if (!iso) return "jamais";
  const minutes = Math.round((Date.now() - Date.parse(iso.includes("T") ? iso : `${iso.replace(" ", "T")}Z`)) / 60_000);
  return minutes < 60 ? `il y a ${minutes} min` : `il y a ${Math.round(minutes / 60)} h`;
}

async function readJson<T>(url: string): Promise<T> {
  try { return (await (await fetch(url, { cache: "no-store" })).json()) as T; } catch { return { ok: false, error: "Worker injoignable" } as T; }
}

function useEditorialData(withConference: boolean) {
  const [funnel, setFunnel] = useState<FunnelResponse | null>(null);
  const [supervisor, setSupervisor] = useState<SupervisorResponse | null>(null);
  const [conference, setConference] = useState<ConferenceResponse | null>(null);
  const load = useCallback(async () => {
    const [f, s, c] = await Promise.all([
      readJson<FunnelResponse>("/api/admin/pipeline/funnel"),
      readJson<SupervisorResponse>("/api/admin/supervisor"),
      withConference ? readJson<ConferenceResponse>("/api/admin/editorial/conference") : Promise.resolve(null),
    ]);
    setFunnel(f); setSupervisor(s); setConference(c);
  }, [withConference]);
  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 60_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);
  return { funnel, supervisor, conference, reload: load };
}

/**
 * Haut de l'accueil : un état clair et la liste de ce qui demande une action.
 * Les blocages traités automatiquement sont signalés comme tels.
 */
export function EditorialTodo() {
  const { funnel, supervisor, reload } = useEditorialData(false);
  const [running, setRunning] = useState(false);
  const open = (supervisor?.incidents ?? []).filter((incident) => incident.status === "open");
  const business = funnel?.business;
  const blockers = (business?.blockers ?? []).filter((blocker) => blocker.code !== "AWAITING_REVIEW" && blocker.code !== "REVIEW_REJECTED");
  const loading = !funnel || !supervisor;
  const allGood = !loading && !open.length && !blockers.some((blocker) => BLOCKER_ACTIONS[blocker.code]?.href);

  const check = async () => {
    setRunning(true);
    try { await fetch("/api/admin/supervisor", { method: "POST" }); await reload(); } finally { setRunning(false); }
  };

  return (
    <section className="mt-4 min-w-0 rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5" aria-labelledby="todo-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="todo-title" className="text-lg font-semibold text-neutral-950">À faire</h2>
        <button type="button" onClick={check} disabled={running} className="touch-target inline-flex min-h-11 items-center rounded-lg border border-[var(--bn-line)] px-3 text-sm font-semibold text-[var(--bn-navy)] disabled:opacity-60">
          {running ? "Vérification…" : "Vérifier maintenant"}
        </button>
      </div>
      {loading ? <p className="mt-3 text-sm text-neutral-500">Chargement…</p> : null}
      {allGood ? <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">Rien à faire : la rédaction automatique tourne normalement.</p> : null}
      <ul className="mt-3 space-y-2">
        {open.map((incident) => (
          <li key={incident.key} className={`rounded-lg border p-3 text-sm ${incident.severity === "critical" ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
            <p className="font-semibold">{incident.title}</p>
            <p className="mt-1 break-words">{incident.detail}</p>
          </li>
        ))}
        {blockers.map((blocker) => {
          const action = BLOCKER_ACTIONS[blocker.code];
          return (
            <li key={blocker.code} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bn-surface)] p-3 text-sm">
              <span className="min-w-0">
                <span className="font-semibold tabular-nums">{blocker.count}</span> · {blocker.label}
                {action ? <span className="block text-xs text-neutral-500">{action.text}</span> : null}
              </span>
              {action?.href ? <Link href={action.href} className="shrink-0 font-semibold text-[var(--bn-navy)] underline">Ouvrir</Link> : null}
            </li>
          );
        })}
      </ul>
      {supervisor?.ok && supervisor.health?.heartbeatAgeMinutes != null ? <p className="mt-3 text-xs text-neutral-500">Dernière vérification automatique il y a {supervisor.health.heartbeatAgeMinutes} min · alertes e-mail en veille.</p> : null}
    </section>
  );
}

/** Onglet « Rédaction » : entonnoir chiffré, agents et plan du jour. */
export function EditorialDetails() {
  const { funnel, conference } = useEditorialData(true);
  const business = funnel?.business;
  return (
    <div className="space-y-4">
      {business ? (
        <section className="rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5" aria-labelledby="funnel-title">
          <h3 id="funnel-title" className="text-base font-semibold text-neutral-950">Des sujets RSS aux articles (24 h)</h3>
          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Sujets RSS", business.rawItems],
              ["Brouillons", business.drafts],
              ["Publiés", business.published],
              ["Refusés", business.rejected],
              ["Bloqués", business.blocked],
              ["Taux de publication", `${business.conversion.publishedPerDraft} %`],
            ].map(([label, value]) => (
              <div key={String(label)} className="min-w-0 rounded-lg bg-[var(--bn-surface)] p-3">
                <dt className="break-words text-xs font-medium text-neutral-600">{label}</dt>
                <dd className="mt-1 text-xl font-bold tabular-nums text-neutral-950">{value}</dd>
              </div>
            ))}
          </dl>
          {business.queryError ? <p className="mt-2 text-sm text-red-700">Lecture partielle : {business.queryError}</p> : null}
        </section>
      ) : funnel ? <p className="text-sm text-red-700">Données indisponibles : {funnel.error ?? "erreur"}</p> : <p className="text-sm text-neutral-500">Chargement…</p>}

      {funnel?.technical?.length ? (
        <section className="rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5" aria-labelledby="agents-title">
          <h3 id="agents-title" className="text-base font-semibold text-neutral-950">Agents (état technique)</h3>
          <ul className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {funnel.technical.map((agent) => (
              <li key={agent.agent} className="flex min-w-0 items-center justify-between gap-2 rounded-lg bg-[var(--bn-surface)] px-3 py-2">
                <span className="min-w-0 truncate">{AGENT_LABELS[agent.agent] ?? agent.agent}</span>
                <span className={`shrink-0 text-xs ${agent.errors ? "text-red-700" : "text-neutral-500"}`}>{minutesAgo(agent.last_at)}{agent.errors ? ` · ${agent.errors} erreur(s)` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {conference?.subjects?.length ? (
        <section className="rounded-xl border border-[var(--bn-line)] bg-white p-4 sm:p-5" aria-labelledby="conference-title">
          <h3 id="conference-title" className="text-base font-semibold text-neutral-950">Conférence de rédaction du jour ({conference.subjects.length} sujets)</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs text-neutral-500"><tr><th className="py-2 pr-3 font-medium">Sujet</th><th className="py-2 pr-3 font-medium">Format</th><th className="py-2 pr-3 font-medium">Sources</th><th className="py-2 font-medium">Statut</th></tr></thead>
              <tbody className="divide-y divide-[var(--bn-line)]">
                {conference.subjects.map((subject) => (
                  <tr key={subject.id}>
                    <td className="py-2 pr-3 align-top"><span className="block break-words font-medium">{subject.title}</span><span className="text-xs text-neutral-500">{subject.category}</span></td>
                    <td className="py-2 pr-3 align-top">{conference.formats?.[subject.format] ?? subject.format}</td>
                    <td className="py-2 pr-3 align-top">{subject.sourcing}</td>
                    <td className="py-2 align-top">{subject.requiresHuman ? <span className="text-amber-800">{subject.requiresHuman}</span> : <span className="text-emerald-800">Automatique</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
