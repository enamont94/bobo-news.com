import type { AdSlotConfig } from "@/lib/types";

const placementLabels: Record<AdSlotConfig["slot"], string> = {
  homepage_top: "Homepage haut",
  homepage_middle: "Homepage milieu",
  homepage_sidebar: "Homepage colonne",
  category_sidebar: "Catégorie colonne",
  article_top: "Article haut",
  article_middle: "Article milieu",
  article_bottom: "Article bas",
};

export function AdSlotsTable({ slots }: { slots: AdSlotConfig[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {slots.map((slot) => (
        <article key={slot.slot} className="border border-neutral-200 bg-white p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-semibold text-neutral-950">{slot.slot}</h2>
              <p className="mt-1 text-sm text-neutral-600">{placementLabels[slot.slot]}</p>
            </div>
            <span className={`w-fit border px-2 py-1 text-xs font-semibold ${slot.active ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-neutral-300 bg-neutral-100 text-neutral-600"}`}>
              {slot.active ? "Actif" : "Inactif"}
            </span>
          </div>
          <div className="mt-4 flex min-h-24 items-center justify-center border border-dashed border-neutral-300 bg-neutral-50 px-4 text-center text-sm text-neutral-500">
            Placeholder {slot.format} - {slot.label}
          </div>
          <div className="mt-4 flex items-center justify-between gap-4">
            <p className="text-sm text-neutral-600">Format : {slot.format}</p>
            <button type="button" className="border border-neutral-300 px-3 py-2 text-sm font-semibold text-neutral-700">
              Modifier
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
