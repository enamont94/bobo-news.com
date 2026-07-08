import Link from "next/link";
import { ArticleImage } from "@/components/media/article-image";
import { routes } from "@/lib/routes";
import type { Dossier } from "@/lib/types";

type DossierCardProps = {
  dossier: Dossier;
};

export function DossierCard({ dossier }: DossierCardProps) {
  const hasImage = Boolean(dossier.imageUrl && dossier.imageUrl.trim() !== "");
  return (
    <article className="border border-neutral-200 bg-white">
      {hasImage && (
        <ArticleImage
          src={dossier.imageUrl}
          alt={dossier.title}
          title={dossier.title}
          category={dossier.category}
          ratio="inline"
          id={dossier.id}
          slug={dossier.id}
          className="aspect-[16/9] min-h-0 border-x-0 border-t-0"
        />
      )}
      <div className="p-4">
        <h3 className="text-base font-semibold text-neutral-950">{dossier.title}</h3>
        <p className="mt-2 text-sm leading-6 text-neutral-600">{dossier.description}</p>
        <Link
          href={routes.category(dossier.category)}
          className="touch-target mt-4 block w-full border border-neutral-200 px-4 py-2 text-center text-sm font-semibold text-neutral-950 hover:bg-neutral-50"
        >
          Lire le dossier
        </Link>
      </div>
    </article>
  );
}
