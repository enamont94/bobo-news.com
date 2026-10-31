"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, RefreshCw, X } from "lucide-react";
import { AGENTS, AGENT_ORDER, STATUS_STYLE, type AgentId, type OfficeData } from "./agents";

// Three.js n'est chargé que dans le navigateur, et seulement sur cette page.
const OfficeScene = dynamic(() => import("./office-scene"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-neutral-500">
      <span className="inline-flex items-center gap-2"><Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> Chargement du bureau…</span>
    </div>
  ),
});

const REFRESH_MS = 30_000;

function since(iso: string | null) {
  if (!iso) return "—";
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "à l’instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `il y a ${hours} h` : new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export function AgentOffice({ initial }: { initial: OfficeData }) {
  const [data, setData] = useState(initial);
  const [selected, setSelected] = useState<AgentId | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const next = (await fetch("/api/admin/office", { cache: "no-store" }).then((response) => response.json()).catch(() => null)) as OfficeData | null;
    if (next?.agents?.length) setData(next);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const agent = selected ? data.agents.find((item) => item.id === selected) : undefined;

  return (
    <div className="grid gap-4">
      {data.mode === "demo" ? (
        <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span><strong>Mode démo</strong> : données d’exemple, le backend ne répond pas ({data.reason}).</span>
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-2" aria-label="Agents">
          {AGENT_ORDER.map((id) => {
            const state = data.agents.find((item) => item.id === id);
            if (!state) return null;
            return (
              <li key={id}>
                <button type="button" onClick={() => setSelected(id)} aria-pressed={selected === id} className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm font-semibold ${selected === id ? "border-[#0b2f8a] bg-blue-50 text-[#0b2f8a]" : "border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50"}`}>
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_STYLE[state.status].color }} />
                  {AGENTS[id].name}
                  <span className="sr-only">: {STATUS_STYLE[state.status].label}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={() => void refresh()} disabled={refreshing} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 text-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-60">
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> {data.mode === "live" ? `Données réelles · ${since(data.generatedAt)}` : "Réessayer"}
        </button>
      </div>

      <div className="relative h-[62vh] min-h-[360px] overflow-hidden rounded-2xl border border-neutral-200 bg-[#eef2f7]">
        <OfficeScene agents={data.agents} selected={selected} onSelect={setSelected} />
        <p className="pointer-events-none absolute bottom-2 left-3 text-xs text-neutral-500">Glisser pour tourner · molette ou pincer pour zoomer · cliquer sur un agent</p>

        {agent ? (
          <aside className="absolute inset-x-2 bottom-2 rounded-xl border border-neutral-200 bg-white/95 p-4 shadow-lg backdrop-blur sm:inset-x-auto sm:right-3 sm:top-3 sm:bottom-auto sm:w-80" aria-labelledby="agent-title" aria-live="polite">
            <div className="flex items-start justify-between gap-2">
              <h2 id="agent-title" className="text-base font-bold text-neutral-950">{AGENTS[agent.id].name}</h2>
              <button type="button" onClick={() => setSelected(null)} className="grid h-8 w-8 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100" aria-label="Fermer"><X aria-hidden="true" className="h-4 w-4" /></button>
            </div>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: STATUS_STYLE[agent.status].color }}>
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_STYLE[agent.status].color }} />
              {STATUS_STYLE[agent.status].label}
            </p>
            <dl className="mt-3 grid gap-2 text-sm">
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Mission</dt><dd className="text-neutral-800">{AGENTS[agent.id].mission}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Dernière action · {since(agent.lastActionAt)}</dt><dd className="text-neutral-800">{agent.lastAction}</dd></div>
              <div><dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Activité</dt><dd className="text-neutral-800">{agent.metric}</dd></div>
              {agent.error ? <div><dt className="text-xs font-semibold uppercase tracking-wide text-red-600">Erreur</dt><dd className="text-red-700">{agent.error}</dd></div> : null}
            </dl>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
