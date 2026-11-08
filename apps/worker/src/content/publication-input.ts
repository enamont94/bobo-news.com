export function normalizePhotoCredit(value?: string | null) {
  const credit = value?.trim();
  if (!credit || /^(?:photo\s*)?d\.?\s*r\.?$/i.test(credit)) return "© BoboNews / BoboProd";
  return credit.replace(/^Photo\s+DR\s*\/\s*/i, "Source : ");
}

export function publicationDates(status: string, published?: string | null, scheduled?: string | null, now = Date.now()) {
  const iso = (value?: string | null) => {
    if (!value) return null;
    const normalized = value.replace(" ", "T");
    const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : `${normalized}Z`);
    if (!Number.isFinite(date.getTime())) throw new Error("Date de publication invalide.");
    return date.toISOString();
  };
  const publishedAt = iso(published);
  const scheduledAt = status === "scheduled" ? iso(scheduled) : null;
  if (status === "scheduled" && (!scheduledAt || Date.parse(scheduledAt) <= now)) throw new Error("Choisissez une date de programmation future.");
  if (status === "published" && publishedAt && Date.parse(publishedAt) > now) throw new Error("Date de publication future : utilisez le statut programmé.");
  return { publishedAt: status === "published" ? publishedAt ?? new Date(now).toISOString() : publishedAt, scheduledAt };
}
