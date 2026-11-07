import { LoaderCircle } from "lucide-react";

export default function AdminLoading() {
  return (
    <section className="min-w-0 space-y-6" aria-busy="true" aria-label="Chargement de l’administration">
      <p role="status" className="flex items-center gap-2 text-sm font-medium text-neutral-700">
        <LoaderCircle aria-hidden="true" className="h-5 w-5 shrink-0 motion-safe:animate-spin" />
        Chargement de la page…
      </p>
      <div aria-hidden="true" className="space-y-6 motion-safe:animate-pulse">
        <div className="space-y-3">
          <div className="h-7 w-40 max-w-full rounded bg-neutral-200" />
          <div className="h-4 w-72 max-w-full rounded bg-neutral-100" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map(item => (
            <div key={item} className="min-w-0 space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
              <div className="h-3 w-20 max-w-full rounded bg-neutral-100" />
              <div className="h-8 w-12 rounded bg-neutral-200" />
            </div>
          ))}
        </div>
        <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
          <div className="h-5 w-48 max-w-full rounded bg-neutral-200" />
          {[0, 1, 2].map(item => <div key={item} className="h-14 rounded-lg bg-neutral-100" />)}
        </div>
      </div>
    </section>
  );
}
