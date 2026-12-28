/** Publication programme: hourly from 06:00 through 23:59 in France. */
export function isEditorialPublicationHour(now = new Date()): boolean {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(now));
  return hour >= 6 && hour <= 23;
}

/** Articles permis pendant la nuit (minuit à 7 h) : l'essentiel du quota reste pour l'actualité du jour. */
export const NIGHT_ARTICLES = 2;

/**
 * Nombre d'articles permis à cette heure : le quota suit la trajectoire du jour, avec un article d'avance.
 * Sans cette limite, les 18 articles du 28/12/2026 sont sortis avant 6 h 10 et le site s'est tu jusqu'à minuit.
 */
export function allowedByNow(expected: number, dailyCap: number): number {
  return Math.min(dailyCap, Math.max(NIGHT_ARTICLES, expected + 1));
}
