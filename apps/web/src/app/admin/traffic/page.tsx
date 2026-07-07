import { AdminHeader } from "@/components/admin/admin-header";
import { StatCard } from "@/components/admin/stat-card";
import { categories } from "@/data/mock-categories";
import { getAnalyticsSummary } from "@/services/ads.service";
import nextDynamic from "next/dynamic";
import type { GeoPoint } from "@/components/admin/geo-map";

export const dynamic = "force-dynamic";

// Chargement côté client uniquement (le composant utilise window/ResizeObserver)
const GeoMap = nextDynamic(
  () => import("@/components/admin/geo-map").then((m) => m.GeoMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[300px] items-center justify-center rounded border border-neutral-200 bg-neutral-50">
        <span className="text-sm text-neutral-400">Chargement de la carte…</span>
      </div>
    ),
  },
);

export default async function AdminTrafficPage() {
  const summary = await getAnalyticsSummary("7d");

  const geoPoints: GeoPoint[] = (summary?.geo ?? []).map((item) => ({
    country: item.country,
    region: item.region,
    city: item.city,
    sessions: item.sessions,
    pageViews: item.pageViews,
    activeUsers: item.activeUsers,
  }));

  return (
    <>
      <AdminHeader
        title="Traffic"
        description="Vue first-party des pages vues, sessions, articles, sources et emplacements partenaires. Les donnees restent agregees et ne profilent pas les visiteurs."
      />

      <section className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5">
        <StatCard label="Pages vues" value={summary?.totals?.pageViews ?? 0} detail="7 derniers jours" />
        <StatCard label="Sessions" value={summary?.totals?.sessions ?? 0} detail="Sessions agregees" />
        <StatCard label="Visiteurs consentis" value={summary?.totals?.consentedVisitors ?? 0} detail="Analytics ou mesure ads" />
        <StatCard label="Impressions pub" value={summary?.totals?.adImpressions ?? 0} detail="Slots suivis" />
        <StatCard label="Clics pub" value={summary?.totals?.adClicks ?? 0} detail={`CTR ${summary?.totals?.ctr?.toFixed(1) ?? "0.0"}%`} />
      </section>

      <div className="mt-8 grid gap-6 2xl:grid-cols-2">
        <Panel title="Sources de trafic" description="Referrers et campagnes UTM les plus visibles sur la periode.">
          <SummaryList
            items={(summary?.trafficSources ?? []).slice(0, 8).map((item) => ({
              label: item.source ?? "Source inconnue",
              value: `${item.visits ?? 0} visites`,
            }))}
          />
        </Panel>

        <Panel title="Geographie approximative" description="Pays, regions et villes agreges cote serveur. Granularite : ville ou zone — aucune adresse precise.">
          {/* Carte de géolocalisation */}
          <GeoMap points={geoPoints} />

          {/* Liste texte complémentaire sous la carte */}
          {geoPoints.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-neutral-400">Détail par zone</p>
              <SummaryList
                items={geoPoints.slice(0, 8).map((item) => ({
                  label: [item.city, item.region, item.country].filter(Boolean).join(" — ") || "Geographie inconnue",
                  value: `${item.sessions ?? 0} sessions — ${item.pageViews ?? 0} vues${(item.activeUsers ?? 0) > 0 ? ` — ${item.activeUsers} actif(s)` : ""}`,
                }))}
              />
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 2xl:grid-cols-2">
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

      <div className="mt-6 grid gap-6 2xl:grid-cols-2">
        <Panel title="Appareils" description="Types d'appareils et navigateurs detectes de maniere agregee.">
          <SummaryList
            items={(summary?.devices ?? []).slice(0, 8).map((item) => ({
              label: [item.deviceType, item.browser].filter(Boolean).join(" - ") || "Appareil inconnu",
              value: `${item.sessions ?? 0} sessions - ${item.pageViews ?? 0} vues`,
            }))}
          />
        </Panel>

        <Panel title="Consentement et audience" description="Collecte volontaire et strictement limitee.">
          <SummaryList
            items={[
              { label: "Analytics", value: `${summary?.consent?.analytics ?? 0} sessions consenties` },
              { label: "Ads measurement", value: `${summary?.consent?.ads ?? 0} visiteurs consentis` },
              { label: "Age et genre", value: summary?.audience?.ageGender ?? "Non collectes" },
            ]}
          />
        </Panel>
      </div>

      <section className="mt-6 border border-neutral-200 bg-white p-4 sm:p-5">
        <h2 className="text-base font-semibold text-neutral-950 sm:text-lg">Cible editoriale</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:mt-4 xl:grid-cols-3">
          {categories.map((category) => (
            <div key={category.slug} className="border border-neutral-200 bg-neutral-50 p-4 text-sm">
              <p className="font-semibold text-neutral-950">{category.label}</p>
              <p className="mt-1 text-neutral-600">Objectif : 5 articles publies par categorie.</p>
            </div>
          ))}
        </div>
      </section>
    </>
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
    return <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-sm text-neutral-600">Pas encore assez de donnees trafic.</p>;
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
