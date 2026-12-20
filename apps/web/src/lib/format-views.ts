const compactFormat = new Intl.NumberFormat("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

/** 1 234 567 → « 1,2 M vues » ; 12 345 → « 12 k vues ». */
export function formatViews(views: number) {
  return `${compactFormat.format(views)} vue${views > 1 ? "s" : ""}`;
}
