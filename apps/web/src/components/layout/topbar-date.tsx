"use client";

const formatter = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Paris",
});

export function TopbarDate() {
  return <span>Paris, {formatter.format(new Date())}</span>;
}
