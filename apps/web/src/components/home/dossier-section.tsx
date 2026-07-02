import { DossierCard } from "./dossier-card";
import { SectionHeader } from "@/components/ui/section-header";
import type { Dossier } from "@/lib/types";

type DossierSectionProps = {
  dossiers: Dossier[];
};

export function DossierSection({ dossiers }: DossierSectionProps) {
  return (
    <section>
      <SectionHeader title="Rubriques" />
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))]">
        {dossiers.map((dossier) => (
          <DossierCard key={dossier.id} dossier={dossier} />
        ))}
      </div>
    </section>
  );
}
