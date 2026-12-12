/**
 * Recherche publique sur la liste du catalogue (copie R2 / mémoire), sans lecture
 * intégrale de D1 : auparavant, chaque recherche relisait tous les articles publiés
 * (LIKE sur le texte complet), soit des milliers de lignes par requête.
 */

type Item = { title?: unknown; excerpt?: unknown; category?: unknown; tags?: unknown; published_at?: unknown; publishedAt?: unknown; created_at?: unknown };

export function normalizeSearchText(value: unknown): string {
  const text = Array.isArray(value) ? value.join(" ") : typeof value === "string" ? value : "";
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function time(item: Item) {
  const value = Date.parse(String(item.published_at ?? item.publishedAt ?? item.created_at ?? ""));
  return Number.isFinite(value) ? value : 0;
}

/** Articles dont le titre, le chapô, la catégorie ou les mots-clés contiennent tous les mots cherchés. */
export function searchCatalogItems<T extends Item>(items: T[], query: string, limit: number): T[] {
  const phrase = normalizeSearchText(query);
  const tokens = phrase.split(" ").filter((token) => token.length >= 2);
  if (!tokens.length) return [];
  const scored: Array<{ item: T; score: number; at: number }> = [];
  for (const item of items) {
    const title = normalizeSearchText(item.title);
    const rest = `${normalizeSearchText(item.excerpt)} ${normalizeSearchText(item.category)} ${normalizeSearchText(item.tags)}`;
    if (!tokens.every((token) => title.includes(token) || rest.includes(token))) continue;
    const score = (title.includes(phrase) ? 100 : 0) + tokens.filter((token) => title.includes(token)).length * 10;
    scored.push({ item, score, at: time(item) });
  }
  return scored.sort((a, b) => b.score - a.score || b.at - a.at).slice(0, limit).map((entry) => entry.item);
}
