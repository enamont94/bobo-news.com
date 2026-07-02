import { SectionHeader } from "@/components/ui/section-header";
import { ImagePlaceholder } from "@/components/media/image-placeholder";
import type { Dossier } from "@/lib/types";

type DossierSectionProps = {
  dossiers: Dossier[];
};

export function DossierSection({ dossiers }: DossierSectionProps) {
  return (
    <section>
      <SectionHeader title="Nos dossiers" />
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
        {dossiers.map((dossier) => (
          <article key={dossier.id} className="border border-neutral-200 bg-white">
            <ImagePlaceholder label={dossier.title} className="aspect-[16/9] min-h-0 border-x-0 border-t-0" />
            <div className="p-4">
              <h3 className="text-base font-semibold text-neutral-950">{dossier.title}</h3>
              <p className="mt-2 text-sm leading-6 text-neutral-600">{dossier.description}</p>
              <button className="touch-target mt-4 w-full border border-neutral-200 px-4 py-2 text-sm font-semibold text-neutral-950">
                Lire le dossier
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
