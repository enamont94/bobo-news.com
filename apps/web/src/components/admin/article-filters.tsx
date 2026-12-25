import { categories } from "@/data/mock-categories";
import Link from "next/link";

export function ArticleFilters({
  defaults,
}: {
  defaults?: {
    q?: string;
    category?: string;
    status?: string;
    conformity?: string;
  };
}) {
  return (
    <form className="grid gap-3 border border-neutral-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1.4fr)_repeat(4,minmax(120px,1fr))]">
      <label className="text-sm font-medium text-neutral-700">
        Recherche
        <input
          name="q"
          type="search"
          defaultValue={defaults?.q}
          placeholder="Titre, source, tag"
          className="mt-1 h-10 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950"
        />
      </label>
      <label className="text-sm font-medium text-neutral-700">
        Categorie
        <select name="category" defaultValue={defaults?.category ?? ""} className="mt-1 h-10 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950">
          <option value="">Toutes</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium text-neutral-700">
        Statut base
        <select name="status" defaultValue={defaults?.status ?? ""} className="mt-1 h-10 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950">
          <option value="">Tous</option>
          <option value="draft">Brouillon</option>
          <option value="published">Publie</option>
          <option value="scheduled">Programme</option>
          <option value="archived">Archive</option>
        </select>
      </label>
      <label className="text-sm font-medium text-neutral-700">
        Conformite
        <select name="conformity" defaultValue={defaults?.conformity ?? ""} className="mt-1 h-10 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950">
          <option value="">Tous</option>
          <option value="blocked">Articles bloques</option>
          <option value="conform">Articles conformes</option>
          <option value="too-short">Contenu trop court</option>
          <option value="missing-image">Sans image</option>
          <option value="sensitive">Sujets sensibles à valider</option>
        </select>
      </label>
      <div className="flex items-end gap-2">
        <button type="submit" className="h-10 flex-1 border border-neutral-950 bg-neutral-950 px-3 text-sm font-semibold text-white">
          Filtrer
        </button>
        <Link href="/admin/articles" className="inline-flex h-10 items-center border border-neutral-300 px-3 text-sm font-semibold text-neutral-700">
          Reset
        </Link>
      </div>
    </form>
  );
}
