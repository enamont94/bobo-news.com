const PARIS_TIME_ZONE = "Europe/Paris";

export function formatPublicationDate(publishedAt?: string, mode: "card" | "article" = "card") {
  if (!publishedAt) {
    return "Non publie";
  }

  const date = parseDate(publishedAt);

  if (!date) {
    return "Non publie";
  }

  const now = new Date();
  const dateKey = formatDateKey(date);
  const todayKey = formatDateKey(now);
  const yesterdayKey = formatDateKey(new Date(now.getTime() - 86_400_000));
  const time = new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

  if (mode === "article") {
    return `Publie le ${formatLongDate(date)} a ${time}`;
  }

  if (dateKey === todayKey) {
    return `Publie a ${time}`;
  }

  if (dateKey === yesterdayKey) {
    return `Publie hier a ${time}`;
  }

  return `Publie le ${formatLongDate(date)} a ${time}`;
}

function parseDate(value: string) {
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : `${normalized}Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function formatDateKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PARIS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatLongDate(date: Date) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS_TIME_ZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/** Heure courante côté serveur, au moment du rendu de la requête (pages dynamiques). */
export function currentTimestamp() {
  return Date.now();
}

