import { CONTENT_NATURE_LABELS, detectContentNature } from "@/lib/content-nature";

type Props = { title: string; tags?: string[] | null; badge?: string | null };

/** Étiquette de nature (rien pour une actualité classique). */
export function ContentNatureBadge(props: Props) {
  const nature = detectContentNature(props);
  if (nature === "actualite") return null;
  const sponsored = nature === "sponsorise";
  return (
    <span className={`content-nature-badge inline-flex w-fit items-center rounded-full px-2.5 py-1 text-[var(--text-xs)] font-semibold leading-none ${sponsored ? "bg-amber-100 text-amber-900" : "bg-[var(--bn-blue-50)] text-[var(--bn-navy)]"}`}>
      {CONTENT_NATURE_LABELS[nature]}
    </span>
  );
}
