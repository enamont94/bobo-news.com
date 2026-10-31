import { AdminHeader } from "@/components/admin/admin-header";
import { categories } from "@/data/mock-categories";
import { getAnalyticsSummary } from "@/services/ads.service";
import { TrafficClient } from "@/components/admin/traffic-client";
import { adminMetadata } from "@/lib/admin-pages";

export const metadata = adminMetadata("/admin/traffic");

export const dynamic = "force-dynamic";

export default async function AdminTrafficPage() {
  const summary = await getAnalyticsSummary("7d");

  // Si on n'arrive pas à charger les stats ou que le secret est manquant
  const initialSummary = summary ?? {
    range: "7d",
    totals: { pageViews: 0, sessions: 0, consentedVisitors: 0, adImpressions: 0, adClicks: 0, ctr: 0 },
    trafficSources: [],
    topPages: [],
    geo: [],
    devices: [],
    consent: { analytics: 0, ads: 0 },
    audience: { ageGender: "Données non disponibles" },
    ads: [],
  };

  return (
    <>
      <AdminHeader
        title="Audience"
        description="Visiteurs en direct, pages vues et articles les plus lus. Mesure anonyme, soumise au consentement."
      />

      {/* Partie interactive gérant les filtres et les animations */}
      <TrafficClient initialSummary={initialSummary} />

      {/* Objectifs par catégorie éditoriale */}
      <section className="mt-8 border border-neutral-200 bg-white p-4 sm:p-5">
        <h2 className="text-base font-semibold text-neutral-950 sm:text-lg">Cible éditoriale</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:mt-4 xl:grid-cols-3">
          {categories.map((category) => (
            <div key={category.slug} className="border border-neutral-200 bg-neutral-50 p-4 text-sm">
              <p className="font-semibold text-neutral-950">{category.label}</p>
              <p className="mt-1 text-neutral-600">Objectif : 5 articles publiés par catégorie.</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
