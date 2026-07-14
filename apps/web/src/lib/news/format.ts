const PARIS_TIME_ZONE = "Europe/Paris";

export function formatNewsDate(publishedAt: string | null): string {
  if (!publishedAt) return "Date inconnue";

  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) return "Date inconnue";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.round(diffMs / 60_000);
  const diffH = Math.round(diffMin / 60);
  const diffD = Math.round(diffH / 24);

  if (diffMin < 1) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  if (diffH < 24) return `Il y a ${diffH} h`;

  const time = new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

  const sameDay = isSameDay(date, now);
  const yesterday = new Date(now.getTime() - 86_400_000);

  if (sameDay) return `Aujourd'hui à ${time}`;
  if (isSameDay(date, yesterday)) return `Hier à ${time}`;
  if (diffD <= 7) return `Il y a ${diffD} j à ${time}`;

  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS_TIME_ZONE,
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function isSameDay(a: Date, b: Date): boolean {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: PARIS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(a) === fmt.format(b);
}