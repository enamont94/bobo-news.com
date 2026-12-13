import { FAITS, JOURNEES, SAINTS, type HistoricalFact } from "@/config/ephemeride";

const PARIS_TIME_ZONE = "Europe/Paris";
const DAY_MS = 86_400_000;

export type Ephemeride = {
  /** « dimanche 13 décembre 2026 » */
  dateLabel: string;
  saint: string;
  celebrations: string[];
  fact: HistoricalFact & { yearLabel: string; yearsAgo: number };
  dayOfYear: number;
  daysLeft: number;
};

/** Année, mois (1-12) et jour du calendrier à Paris pour un instant donné. */
export function parisDateParts(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PARIS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** Date de Pâques (calendrier grégorien, algorithme de Meeus/Jones/Butcher), en UTC. */
export function easterSunday(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(year, month - 1, day);
}

/** Dernier dimanche du mois (month : 1-12), en UTC. */
function lastSunday(year: number, month: number) {
  const last = new Date(Date.UTC(year, month, 0));
  return last.getTime() - last.getUTCDay() * DAY_MS;
}

/** n-ième dimanche du mois (month : 1-12), en UTC. */
function nthSunday(year: number, month: number, n: number) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  return first.getTime() + ((7 - first.getUTCDay()) % 7) * DAY_MS + (n - 1) * 7 * DAY_MS;
}

/** Fêtes à date variable célébrées en France pour une année donnée. */
export function movableCelebrations(year: number): Map<number, string[]> {
  const easter = easterSunday(year);
  const pentecost = easter + 49 * DAY_MS;
  // Fête des mères : dernier dimanche de mai, ou premier dimanche de juin s'il coïncide avec la Pentecôte.
  let mothersDay = lastSunday(year, 5);
  if (mothersDay === pentecost) mothersDay += 7 * DAY_MS;

  const entries: [number, string][] = [
    [easter - 47 * DAY_MS, "Mardi gras"],
    [easter - 46 * DAY_MS, "Mercredi des Cendres, début du Carême"],
    [easter - 7 * DAY_MS, "Dimanche des Rameaux"],
    [easter, "Pâques"],
    [easter + DAY_MS, "Lundi de Pâques"],
    [easter + 39 * DAY_MS, "Ascension"],
    [pentecost, "Pentecôte"],
    [pentecost + DAY_MS, "Lundi de Pentecôte"],
    [nthSunday(year, 3, 1), "Fête des grands-mères"],
    [lastSunday(year, 3), "Passage à l’heure d’été"],
    [lastSunday(year, 10), "Passage à l’heure d’hiver"],
    [mothersDay, "Fête des mères"],
    [nthSunday(year, 6, 3), "Fête des pères"],
  ];

  const byDay = new Map<number, string[]>();
  for (const [time, label] of entries) byDay.set(time, [...(byDay.get(time) ?? []), label]);
  return byDay;
}

export function formatYear(year: number) {
  return year < 0 ? `${-year} av. J.-C.` : String(year);
}

/** Éphéméride du jour, calculée à l'heure de Paris. */
export function getEphemeride(now: Date = new Date()): Ephemeride {
  const { year, month, day } = parisDateParts(now);
  const today = Date.UTC(year, month - 1, day);
  const key = `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const dateLabel = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(today));

  const fact = FAITS[month - 1][day - 1];
  const dayOfYear = Math.round((today - Date.UTC(year, 0, 1)) / DAY_MS) + 1;
  const daysInYear = Math.round((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY_MS);

  return {
    dateLabel,
    saint: SAINTS[month - 1][day - 1],
    celebrations: [...(movableCelebrations(year).get(today) ?? []), ...(JOURNEES[key] ?? [])],
    fact: {
      ...fact,
      yearLabel: formatYear(fact.year),
      // Pas d'année zéro dans le calendrier : on la saute pour les dates av. J.-C.
      yearsAgo: year - fact.year - (fact.year < 0 ? 1 : 0),
    },
    dayOfYear,
    daysLeft: daysInYear - dayOfYear,
  };
}
