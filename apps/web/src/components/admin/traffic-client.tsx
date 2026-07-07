"use client";

import { useState, useTransition } from "react";
import { StatCard } from "@/components/admin/stat-card";
import { GeoMapClient } from "@/components/admin/geo-map-client";
import type { GeoPoint } from "@/components/admin/geo-map";
import { Loader2 } from "lucide-react";

import type { AnalyticsSummaryResponse } from "@/services/ads.service";

const RANGES = [
  { value: "1d", label: "Aujourd'hui" },
  { value: "2d", label: "Hier" },
  { value: "7d", label: "7 jours" },
  { value: "30d", label: "30 jours" },
];

export function TrafficClient({ initialSummary }: { initialSummary: AnalyticsSummaryResponse }) {
  const [summary, setSummary] = useState<AnalyticsSummaryResponse>(initialSummary);
  const [activeRange, setActiveRange] = useState("7d");
  const [isPending, startTransition] = useTransition();

  const handleRangeChange = (range: string) => {
    setActiveRange(range);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/traffic/summary?range=${range}`);
        if (response.ok) {
          const data = await response.json();
          if (data.ok && data.summary) {
            setSummary(data.summary);
          }
        }
      } catch (error) {
        console.error("Failed to load traffic summary:", error);
      }
    });
  };

  const geoPoints: GeoPoint[] = (summary?.geo ?? []).map((item) => ({
    country: item.country,
    region: item.region,
    city: item.city,
    sessions: item.sessions,
    pageViews: item.pageViews,
    activeUsers: item.activeUsers,
  }));

  const getDetailLabel = () => {
    switch (activeRange) {
      case "1d":
        return "Aujourd'hui (dernières 24h)";
      case "2d":
        return "Hier et aujourd'hui";
      case "7d":
        return "7 derniers jours";
      case "30d":
        return "30 derniers jours";
      default:
        return "";
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Filtres de Période */}
      <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
        <div className="flex items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Période :</p>
          <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-1">
            {RANGES.map((r) => (
              <button
                key={r.value}
                onClick={() => handleRangeChange(r.value)}
                disabled={isPending}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                  activeRange === r.value
                    ? "bg-white text-neutral-950 shadow-sm border border-neutral-200"
                    : "text-neutral-500 hover:text-neutral-900 border border-transparent"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {isPending && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-neutral-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" />
            <span>Mise à jour...</span>
          </div>
        )}
      </div>

      {/* Grid de Stats */}
      <section className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5">
        <StatCard label="Pages vues" value={summary?.totals?.pageViews ?? 0} detail={getDetailLabel()} />
        <StatCard label="Sessions" value={summary?.totals?.sessions ?? 0} detail="Sessions agrégées" />
        <StatCard label="Visiteurs consentis" value={summary?.totals?.consentedVisitors ?? 0} detail="Analytics ou mesure ads" />
        <StatCard label="Impressions pub" value={summary?.totals?.adImpressions ?? 0} detail="Slots suivis" />
        <StatCard label="Clics pub" value={summary?.totals?.adClicks ?? 0} detail={`CTR ${summary?.totals?.ctr?.toFixed(1) ?? "0.0"}%`} />
      </section>

      {/* Panels principaux */}
      <div className="grid gap-6 2xl:grid-cols-2">
        <Panel title="Sources de trafic" description="Referrers et campagnes UTM les plus visibles sur la période.">
          <SummaryList
            items={(summary?.trafficSources ?? []).slice(0, 8).map((item) => ({
              label: item.source ?? "Source inconnue",
              value: `${item.visits ?? 0} visites`,
            }))}
          />
        </Panel>

        <Panel title="Géographie approximative" description="Pays, régions et villes agrégés côté serveur. Granularité : ville ou zone — aucune adresse précise.">
          {/* Carte de géolocalisation */}
          <GeoMapClient points={geoPoints} />

          {/* Liste texte complémentaire sous la carte */}
          {geoPoints.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-400">Détail par zone</p>
              <SummaryList
                items={geoPoints.slice(0, 8).map((item) => ({
                  label: [item.city, item.region, item.country].filter(Boolean).join(" — ") || "Géographie inconnue",
                  value: `${item.sessions ?? 0} sessions — ${item.pageViews ?? 0} vues${(item.activeUsers ?? 0) > 0 ? ` — ${item.activeUsers} actif(s)` : ""}`,
                }))}
              />
            </div>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 2xl:grid-cols-2">
        <Panel title="Pages et articles" description="Contenus qui attirent le plus de lectures et de clics publicitaires.">
          <SummaryList
            items={(
              (summary?.topPages?.length ? summary.topPages : summary?.topArticles ?? []) as Array<{
                title?: string;
                pagePath?: string;
                articleSlug?: string;
                views?: number;
                clicks?: number;
              }>
            )
              .slice(0, 8)
              .map((item) => ({
                label: item.title ?? item.pagePath ?? item.articleSlug ?? "Contenu inconnu",
                value: `${item.views ?? 0} vues - ${item.clicks ?? 0} clics pub`,
              }))}
          />
        </Panel>

        <Panel title="Emplacements partenaires" description="Impressions, clics et CTR par slot publicitaire.">
          <SummaryList
            items={(summary?.ads ?? []).slice(0, 8).map((item) => ({
              label: item.slotId ?? "Slot inconnu",
              value: `${item.impressions ?? 0} impressions - ${item.clicks ?? 0} clics - ${item.ctr?.toFixed(2) ?? "0.00"}% CTR`,
            }))}
          />
        </Panel>
      </div>

      <div className="grid gap-6 2xl:grid-cols-2">
        <Panel title="Appareils" description="Types d'appareils et navigateurs détectés de manière agrégée.">
          <SummaryList
            items={(summary?.devices ?? []).slice(0, 8).map((item) => ({
              label: [item.deviceType, item.browser].filter(Boolean).join(" - ") || "Appareil inconnu",
              value: `${item.sessions ?? 0} sessions - ${item.pageViews ?? 0} vues`,
            }))}
          />
        </Panel>

        <Panel title="Consentement et audience" description="Collecte volontaire et strictement limitée.">
          <SummaryList
            items={[
              { label: "Analytics", value: `${summary?.consent?.analytics ?? 0} sessions consenties` },
              { label: "Ads measurement", value: `${summary?.consent?.ads ?? 0} visiteurs consentis` },
              { label: "Age et genre", value: summary?.audience?.ageGender ?? "Non collectés" },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-neutral-200 bg-white p-4 sm:p-5">
      <div className="mb-3 sm:mb-4">
        <h2 className="text-base font-semibold text-neutral-950 sm:text-xl">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-neutral-600">{description}</p>
      </div>
      {children}
    </section>
  );
}

function SummaryList({ items }: { items: Array<{ label: string; value: string }> }) {
  if (!items.length) {
    return <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-sm text-neutral-600">Pas encore assez de données trafic.</p>;
  }

  return (
    <div className="divide-y divide-neutral-200 border border-neutral-200">
      {items.map((item) => (
        <div key={`${item.label}-${item.value}`} className="flex items-center justify-between gap-4 bg-neutral-50 px-4 py-3 text-sm">
          <span className="font-medium text-neutral-950">{item.label}</span>
          <span className="text-right text-neutral-600">{item.value}</span>
        </div>
      ))}
    </div>
  );
}
