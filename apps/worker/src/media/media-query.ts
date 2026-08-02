const STOPWORDS = new Set(["le", "la", "les", "un", "une", "des", "de", "du", "d", "et", "ou", "à", "a", "au", "aux", "en", "dans", "sur", "pour", "avec", "par", "ce", "cette", "qui", "que", "son", "sa", "ses", "the", "of", "and"]);

export function buildMediaQuery(title: string, category?: string): string {
  const terms = `${title} ${category ?? ""}`
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9À-ÿ\s-]/g, " ")
    .toLowerCase().split(/\s+/)
    .filter((term) => term.length > 2 && !STOPWORDS.has(term));
  return [...new Set(terms)].slice(0, 8).join(" ");
}

export function normalizeMediaQuery(query: string): string {
  return [...new Set(query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((x) => x && !STOPWORDS.has(x)))]
    .sort().join("-");
}

export async function hashMediaQuery(query: string): Promise<string> {
  const bytes = new TextEncoder().encode(normalizeMediaQuery(query));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
