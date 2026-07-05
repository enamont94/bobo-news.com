import { categories } from "@/data/mock-categories";
import { adminStatusLabels } from "@/lib/admin";
import type { ArticleStatus } from "@/lib/types";

const statuses = Object.keys(adminStatusLabels) as ArticleStatus[];

export function ArticleFilters() {
  return (
    <form className="grid gap-3 border border-neutral-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1.4fr)_repeat(4,minmax(120px,1fr))]">
      <label className="text-sm font-medium text-neutral-700">
        Recherche
        <input
          type="search"
          placeholder="Titre, source, tag"
          className="mt-1 h-10 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950"
        />
      </label>
      <label className="text-sm font-medium text-neutral-700">
        Catégorie
        <select className="mt-1 h-10 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950">
          <option>Toutes</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium text-neutral-700">
        Statut
        <select className="mt-1 h-10 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950">
          <option>Tous</option>
          {statuses.map((status) => (
            <option key={status} value={status}>
              {adminStatusLabels[status]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium text-neutral-700">
        Score min.
        <input
          type="number"
          min="0"
          max="100"
          placeholder="80"
          className="mt-1 h-10 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950"
        />
      </label>
      <label className="text-sm font-medium text-neutral-700">
        Date
        <input
          type="date"
          className="mt-1 h-10 w-full border border-neutral-300 px-3 text-sm outline-none focus:border-neutral-950"
        />
      </label>
    </form>
  );
}
