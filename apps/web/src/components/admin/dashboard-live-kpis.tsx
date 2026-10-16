"use client";

import { useEffect, useRef, useState } from "react";

type Realtime = {
  ok?: boolean;
  generatedAt?: string;
  activeVisitors?: number;
  pageViewsLast30Min?: number;
  perMinute?: Array<{ minute?: string; pageViews?: number }>;
  today?: { pageViews?: number; visitors?: number };
  ads?: { impressionsToday?: number; clicksToday?: number; uniqueClickersToday?: number; ctrToday?: number; clicksLast30Min?: number; byPlacement?: Array<{ placement?: string; impressions?: number; clicks?: number }> };
};

const REFRESH_MS = 10_000;

/**
 * Bandeau temps réel du tableau de bord : données réelles du Worker
 * (audience anonyme + consentie, impressions et clics publicitaires),
 * actualisées toutes les 10 secondes.
 */
export function DashboardLiveKpis() {
  const [data, setData] = useState<Realtime | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/admin/traffic/realtime", { cache: "no-store" });
        const payload = (await response.json()) as Realtime;
        if (cancelled) return;
        if (!response.ok || payload.ok === false) throw new Error("indisponible");
        setData(payload);
        setError(false);
      } catch {
        if (!cancelled) setError(true);
      }
    };
    const first = window.setTimeout(load, 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);

  const series = (data?.perMinute ?? []).map((point) => Number(point.pageViews ?? 0));
  const partner = (data?.ads?.byPlacement ?? []).filter((row) => row.placement?.startsWith("bobo-prod"));
  const partnerClicks = partner.reduce((sum, row) => sum + Number(row.clicks ?? 0), 0);

  return (
    <section className="live-kpis" aria-label="Indicateurs en temps réel">
      <div className="live-kpis__now">
        <p className="live-kpis__label">
          <span className="live-kpis__dot" aria-hidden="true" />
          En ce moment sur le site
        </p>
        <p className="live-kpis__big" aria-live="polite">
          <LiveNumber value={data?.activeVisitors ?? 0} />
          <span> {(data?.activeVisitors ?? 0) > 1 ? "personnes" : "personne"}</span>
        </p>
        <Sparkline values={series} />
        <p className="live-kpis__hint">
          {error ? "Données temps réel indisponibles (vérifiez ADMIN_SECRET)." : data ? `${data.pageViewsLast30Min ?? 0} pages vues sur 30 min · mis à jour toutes les 10 s` : "Chargement…"}
        </p>
      </div>
      <dl className="live-kpis__grid">
        <Kpi label="Pages vues aujourd’hui" value={data?.today?.pageViews ?? 0} />
        <Kpi label="Visiteurs aujourd’hui" value={data?.today?.visitors ?? 0} />
        <Kpi label="Clics publicitaires" value={data?.ads?.clicksToday ?? 0} hint={`${data?.ads?.clicksLast30Min ?? 0} sur 30 min`} />
        <Kpi label="Personnes ayant cliqué" value={data?.ads?.uniqueClickersToday ?? 0} hint={`Bobo Prod : ${partnerClicks} clic${partnerClicks > 1 ? "s" : ""}`} />
        <Kpi label="Impressions pub" value={data?.ads?.impressionsToday ?? 0} />
        <Kpi label="Taux de clic" value={data?.ads?.ctrToday ?? 0} suffix=" %" decimals={1} />
      </dl>
    </section>
  );
}

function Kpi({ label, value, hint, suffix = "", decimals = 0 }: { label: string; value: number; hint?: string; suffix?: string; decimals?: number }) {
  return (
    <div className="live-kpis__kpi">
      <dt>{label}</dt>
      <dd>
        <LiveNumber value={value} decimals={decimals} />
        {suffix}
      </dd>
      {hint ? <p>{hint}</p> : null}
    </div>
  );
}

/** Nombre animé de l'ancienne à la nouvelle valeur, avec un léger flash quand il change. */
function LiveNumber({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [display, setDisplay] = useState(value);
  const [flash, setFlash] = useState(false);
  const previous = useRef(value);

  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (from === value) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const start = performance.now();
    const duration = reduceMotion ? 0 : 700;
    const step = (now: number) => {
      const progress = duration ? Math.min(1, (now - start) / duration) : 1;
      setDisplay(from + (value - from) * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const flashOn = window.setTimeout(() => setFlash(true), 0);
    const flashOff = window.setTimeout(() => setFlash(false), 900);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(flashOn);
      window.clearTimeout(flashOff);
    };
  }, [value]);

  return <span className={flash ? "live-kpis__flash" : undefined}>{display.toLocaleString("fr-FR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</span>;
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <div className="live-kpis__spark live-kpis__spark--empty" aria-hidden="true" />;
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 100},${30 - (value / max) * 26}`).join(" ");
  return (
    <svg className="live-kpis__spark" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label="Pages vues par minute sur les 30 dernières minutes">
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
