"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Globe2, Radio } from "lucide-react";
import type { RealtimeAnalyticsResponse } from "@/services/ads.service";

const REFRESH_INTERVAL_MS = 10_000;
const MINUTES = 30;

type LoadState = "loading" | "ready" | "error";

/**
 * Vue temps réel de /admin/traffic : visiteurs actifs (5 dernières minutes),
 * pages vues minute par minute sur 30 minutes et flux des dernières visites.
 * Rafraîchie toutes les 10 secondes tant que l'onglet est visible.
 */
export function LiveTrafficPanel() {
  const [data, setData] = useState<RealtimeAnalyticsResponse | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/traffic/realtime", { cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      setData((await response.json()) as RealtimeAnalyticsResponse);
      setLastUpdate(new Date());
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(load, 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_INTERVAL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const series = buildMinuteSeries(data?.perMinute ?? []);
  const peak = Math.max(1, ...series.map((point) => point.pageViews));

  return (
    <section className="border border-neutral-200 bg-white p-4 sm:p-5" aria-labelledby="live-traffic-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            {state === "ready" ? <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /> : null}
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${state === "error" ? "bg-red-500" : "bg-emerald-500"}`} />
          </span>
          <h2 id="live-traffic-title" className="text-base font-semibold text-neutral-950 sm:text-xl">
            En direct
          </h2>
        </div>
        <p className="text-xs text-neutral-500" aria-live="polite">
          {state === "error"
            ? "Connexion au Worker impossible — nouvel essai dans 10 s"
            : lastUpdate
              ? `Mis à jour à ${lastUpdate.toLocaleTimeString("fr-FR")} · actualisation toutes les 10 s`
              : "Chargement…"}
        </p>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="flex flex-col justify-center border border-neutral-200 bg-neutral-50 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Visiteurs actifs</p>
          <p className="mt-1 text-5xl font-bold tabular-nums text-neutral-950">{data?.activeVisitors ?? 0}</p>
          <p className="mt-1 text-xs text-neutral-500">sur les 5 dernières minutes</p>
          <p className="mt-4 text-sm text-neutral-700">
            <strong className="tabular-nums">{data?.pageViewsLast30Min ?? 0}</strong> pages vues en 30 min
          </p>
        </div>

        <div className="border border-neutral-200 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Pages vues par minute (30 min)</p>
          <div className="flex h-32 items-end gap-[3px]" role="img" aria-label={`Pages vues par minute, maximum ${peak}`}>
            {series.map((point) => (
              <div
                key={point.key}
                title={`${point.label} — ${point.pageViews} page(s) vue(s)`}
                className={`flex-1 rounded-t-sm ${point.pageViews ? "bg-blue-600" : "bg-neutral-200"}`}
                style={{ height: `${Math.max(4, (point.pageViews / peak) * 100)}%` }}
              />
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-neutral-400">
            <span>-30 min</span>
            <span>maintenant</span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <LiveList
          icon={<Activity aria-hidden="true" className="h-4 w-4" />}
          title="Pages consultées maintenant"
          empty="Aucune page ouverte en ce moment."
          items={(data?.activePages ?? []).map((page) => ({
            key: page.pagePath ?? "",
            label: page.title ?? page.pagePath ?? "Page inconnue",
            value: `${page.visitors ?? 0} actif(s)`,
          }))}
        />
        <LiveList
          icon={<Radio aria-hidden="true" className="h-4 w-4" />}
          title="Dernières visites"
          empty="Aucune visite sur les 30 dernières minutes."
          items={(data?.recentEvents ?? []).map((event, index) => ({
            key: `${event.createdAt}-${index}`,
            label: event.pagePath ?? "/",
            value: [formatAge(event.createdAt), event.city ?? event.country, event.deviceType].filter(Boolean).join(" · "),
          }))}
        />
        <LiveList
          icon={<Globe2 aria-hidden="true" className="h-4 w-4" />}
          title="Pays et sources (30 min)"
          empty="Pas encore de données."
          items={[
            ...(data?.countries ?? []).map((item) => ({ key: `c-${item.country}`, label: countryName(item.country), value: `${item.visitors ?? 0} visiteur(s)` })),
            ...(data?.sources ?? []).map((item) => ({ key: `s-${item.source}`, label: `↳ ${item.source ?? "Direct"}`, value: `${item.visits ?? 0} vue(s)` })),
          ]}
        />
      </div>
    </section>
  );
}

function LiveList({ icon, title, empty, items }: { icon: React.ReactNode; title: string; empty: string; items: Array<{ key: string; label: string; value: string }> }) {
  return (
    <div className="border border-neutral-200">
      <p className="flex items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-4 py-2.5 text-sm font-semibold text-neutral-900">
        {icon}
        {title}
      </p>
      {items.length ? (
        <ul className="max-h-72 divide-y divide-neutral-100 overflow-y-auto">
          {items.map((item) => (
            <li key={item.key} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
              <span className="min-w-0 truncate text-neutral-900" title={item.label}>
                {item.label}
              </span>
              <span className="shrink-0 text-right text-xs text-neutral-500">{item.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-4 text-sm text-neutral-500">{empty}</p>
      )}
    </div>
  );
}

function buildMinuteSeries(points: Array<{ minute?: string; pageViews?: number }>) {
  const byMinute = new Map(points.map((point) => [point.minute?.slice(0, 16), Number(point.pageViews ?? 0)]));
  const now = new Date();
  now.setUTCSeconds(0, 0);

  return Array.from({ length: MINUTES }, (_, index) => {
    const date = new Date(now.getTime() - (MINUTES - 1 - index) * 60_000);
    const key = date.toISOString().slice(0, 16);
    return {
      key,
      label: date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
      pageViews: byMinute.get(key) ?? 0,
    };
  });
}

function formatAge(value?: string) {
  if (!value) return "";
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (!Number.isFinite(seconds)) return "";
  if (seconds < 60) return `il y a ${seconds} s`;
  return `il y a ${Math.round(seconds / 60)} min`;
}

const regionNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["fr"], { type: "region" }) : undefined;

function countryName(code?: string) {
  if (!code || code === "??") return "Pays inconnu";
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}
