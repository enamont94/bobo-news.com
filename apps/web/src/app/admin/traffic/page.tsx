import { AdminHeader } from "@/components/admin/admin-header";
import { StatCard } from "@/components/admin/stat-card";
import { categories } from "@/data/mock-categories";
import { getAnalyticsSummary } from "@/services/ads.service";

export const dynamic = "force-dynamic";

export default async function AdminTrafficPage() {
  const summary = await getAnalyticsSummary("7d");

  return (
    <>
      <AdminHeader
        title="Traffic"
        description="Vue first-party des pages vues, sessions, articles, sources et emplacements partenaires. Les données restent agrégées et ne profilent pas les visiteurs."
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pages vues" value={summary?.totals?.pageViews ?? 0} detail="7 derniers jours" />
        <StatCard label="Sessions" value={summary?.totals?.sessions ?? 0} detail="Sessions agrégées" />
        <StatCard label="Impressions pub" value={summary?.totals?.adImpressions ?? 0} detail="Slots suivis" />
        <StatCard label="Clics pub" value={summary?.totals?.adClicks ?? 0} detail={`CTR ${summary?.totals?.ctr?.toFixed(1) ?? "0.0"}%`} />
      </section>

      <div className="mt-8 grid gap-6 2xl:grid-cols-2">
        <Panel title="Sources de trafic" description="Les referrers et campagnes UTM les plus visibles sur la période.">
          <SummaryList
            items={(summary?.trafficSources ?? []).slice(0, 8).map((item) => ({
              label: item.source ?? "Source inconnue",
              value: `${item.visits ?? 0} visites`,
            }))}
          />
        </Panel>

        <Panel title="Géographie approximative" description="Pays, régions et villes agrégées côté serveur.">
          <SummaryList
            items={(summary?.geo ?? []).slice(0, 8).map((item) => ({
              label: [item.country, item.region, item.city].filter(Boolean).join(" · ") || "Géographie inconnue",
              value: `${item.sessions ?? 0} sessions`,
            }))}
          />
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 2xl:grid-cols-2">
        <Panel title="Pages et articles" description="Les contenus qui attirent le plus de lectures.">
          <SummaryList
            items={(
              (summary?.topArticles ?? summary?.topPages ?? []) as Array<{
                title?: string;
                pagePath?: string;
                articleSlug?: string;
                views?: number;
              }>
            )
              .slice(0, 8)
              .map((item) => ({
                label: item.title ?? item.pagePath ?? item.articleSlug ?? "Contenu inconnu",
                value: `${item.views ?? 0} vues`,
              }))}
          />
        </Panel>

        <Panel title="Emplacements partenaires" description="Impressions et clics par slot publicitaire.">
          <SummaryList
            items={(summary?.ads ?? []).slice(0, 8).map((item) => ({
              label: item.slotId ?? "Slot inconnu",
              value: `${item.impressions ?? 0} impressions · ${item.clicks ?? 0} clics`,
            }))}
          />
        </Panel>
      </div>

      <section className="mt-6 border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-950">Profil audience</h2>
        <p className="mt-2 text-sm leading-6 text-neutral-600">
          Données âge/genre non collectées. Disponible plus tard via sondage volontaire conforme RGPD.
        </p>
      </section>

      <section className="mt-6 border border-neutral-200 bg-white p-5">
        <h2 className="text-lg font-semibold text-neutral-950">Cible éditoriale</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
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
    <section className="border border-neutral-200 bg-white p-5">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-neutral-950">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-neutral-600">{description}</p>
      </div>
      {children}
    </section>
  );
}

function SummaryList({ items }: { items: Array<{ label: string; value: string }> }) {
  if (!items.length) {
    return <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-sm text-neutral-600">Aucune donnée disponible.</p>;
  }

  return (
    <div className="divide-y divide-neutral-200 border border-neutral-200">
      {items.map((item) => (
        <div key={`${item.label}-${item.value}`} className="flex items-center justify-between gap-4 bg-neutral-50 px-4 py-3 text-sm">
          <span className="font-medium text-neutral-950">{item.label}</span>
          <span className="text-neutral-600">{item.value}</span>
        </div>
      ))}
    </div>
  );
}
