/** Publication programme: hourly from 06:00 through 23:59 in France. */
export function isEditorialPublicationHour(now = new Date()): boolean {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(now));
  return hour >= 6 && hour <= 23;
}
