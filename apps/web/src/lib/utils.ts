import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(isoDate?: string) {
  if (!isoDate) {
    return "Non publié";
  }

  const published = new Date(isoDate).getTime();
  const now = new Date("2026-07-02T12:00:00+02:00").getTime();
  const hours = Math.max(1, Math.round((now - published) / 3_600_000));

  return `Il y a ${hours} h`;
}

export function normalizeQuery(value: string) {
  return value.trim().toLocaleLowerCase("fr-FR");
}
