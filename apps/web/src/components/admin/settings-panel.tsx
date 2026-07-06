import { categories } from "@/data/mock-categories";
import type { AdminSettings } from "@/data/mock-admin";
import { categoryLabels } from "@/lib/admin";
import { CATEGORY_ORDER } from "@/lib/editorial-quota";

export function SettingsPanel({ settings }: { settings: AdminSettings }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <section className="border border-neutral-200 bg-white p-4 sm:p-5">
        <h2 className="text-lg font-semibold text-neutral-950">Paramètres généraux</h2>
        <div className="mt-5 grid gap-4">
          <ReadOnlyField label="Nom du site" value={settings.siteName} />
          <ReadOnlyField label="Description" value={settings.description} />
          <ReadOnlyField label="Seuil de publication automatique" value={`${settings.autoPublishThreshold}/100`} />
          <ReadOnlyField label="Objectif global" value={`${settings.dailyTotalTarget} articles / jour`} />
        </div>

        <h3 className="mt-6 text-sm font-semibold text-neutral-950">Objectif par catégorie</h3>
        <p className="mt-1 text-xs text-neutral-500">5 articles / jour et par catégorie, sans jamais publier de contenu faible.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {CATEGORY_ORDER.map((category) => (
            <div key={category} className="flex items-center justify-between border border-neutral-200 px-3 py-2">
              <span className="text-sm font-medium text-neutral-700">{categoryLabels[category]}</span>
              <span className="text-sm font-semibold text-neutral-950">{settings.dailyCategoryQuota[category]} / jour</span>
            </div>
          ))}
        </div>
      </section>

      <aside className="space-y-6">
        <section className="border border-neutral-200 bg-white p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-neutral-950">Catégories fixes</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((category) => (
              <span key={category.slug} className="border border-neutral-300 px-3 py-1 text-sm font-semibold text-neutral-700">
                {category.label}
              </span>
            ))}
          </div>
        </section>
        <section className="border border-neutral-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-neutral-950">Modules futurs</h2>
          <div className="mt-4 space-y-3">
            <ToggleRow label="Assistant IA sur articles" active={settings.assistantEnabledOnArticles} />
            <ToggleRow label="RSS activé" active={settings.rssEnabled} />
            <ToggleRow label="Scoring activé" active={settings.scoringEnabled} />
          </div>
        </section>
      </aside>
    </div>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <label className="block text-sm font-medium text-neutral-700">
      {label}
      <input readOnly value={value} className="mt-1 h-11 w-full border border-neutral-300 bg-neutral-50 px-3 text-sm text-neutral-700" />
    </label>
  );
}

function ToggleRow({ label, active }: { label: string; active: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 border border-neutral-200 px-3 py-2">
      <span className="text-sm font-medium text-neutral-700">{label}</span>
      <span className={`border px-2 py-1 text-xs font-semibold ${active ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-neutral-300 bg-neutral-100 text-neutral-600"}`}>
        {active ? "Oui" : "Non"}
      </span>
    </div>
  );
}
