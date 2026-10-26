"use client";

/**
 * Aperçu du lien tel qu'il apparaîtra une fois partagé (WhatsApp, Facebook,
 * LinkedIn, X, Telegram) : image 1200×630, domaine, titre et description, avec
 * les longueurs recommandées.
 */
export function LinkPreview({ title, description, imageUrl, path }: { title: string; description: string; imageUrl: string; path: string }) {
  const titleTooLong = title.length > 70;
  const descriptionTooLong = description.length > 160;
  return (
    <div className="grid gap-3">
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        <div className="relative aspect-[1200/630] w-full bg-blue-50">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu de l'image de partage réelle
            <img src={imageUrl} alt="" className="h-full w-full object-cover" />
          ) : null}
        </div>
        <div className="grid gap-1 border-t border-neutral-200 bg-neutral-50 px-3 py-2.5">
          <p className="text-[11px] uppercase tracking-wide text-neutral-500">bobo-news.com{path}</p>
          <p className="line-clamp-2 text-sm font-semibold leading-snug text-neutral-950">{title || "Titre de la page"}</p>
          <p className="line-clamp-2 text-xs leading-snug text-neutral-600">{description || "Description de la page"}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
        <span className={titleTooLong ? "font-semibold text-amber-700" : undefined}>Titre : {title.length}/70</span>
        <span className={descriptionTooLong ? "font-semibold text-amber-700" : undefined}>Description : {description.length}/160</span>
        <span>Image : 1200 × 630</span>
      </div>
    </div>
  );
}
