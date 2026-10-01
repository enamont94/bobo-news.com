const STOP_WORDS = new Set([
  "le", "la", "les", "un", "une", "des", "de", "du", "d", "et", "ou", "a", "à", "au", "aux",
  "en", "dans", "sur", "pour", "face", "après", "avant", "entre", "vers", "chez", "par", "avec",
  "son", "sa", "ses", "ce", "cette", "qui", "que", "plus", "sans", "sous", "leurs", "leur",
  "the", "and", "of", "to", "in", "on", "for",
]);

export function buildImageQuery(topic: string): string {
  return generateSemanticQueries(topic)[0] || topic;
}

export function buildFallbackQuery(topic: string): string {
  return buildImageQuery(topic).split(/\s+/).slice(0, 4).join(" ");
}

/**
 * Analyse sémantique heuristique (Alternative 0€)
 * Génère de multiples requêtes précises pour augmenter le taux de réussite.
 */
export function generateSemanticQueries(topic: string, tags: string[] = []): string[] {
  const words = topic
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .map((word) => word.toLowerCase())
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));

  const baseQuery = words.slice(0, 8).join(" ");
  const shortQuery = words.slice(0, 4).join(" ");
  
  const queries = new Set<string>();
  
  // 1. Requête principale complète
  if (baseQuery) queries.add(baseQuery);
  
  // 2. Requête élargie avec les tags
  if (tags.length > 0) {
    queries.add(`${tags[0]} ${shortQuery}`);
    if (tags[1]) queries.add(`${tags[0]} ${tags[1]} ${words[0]}`);
  }

  // 3. Traduction basique (anglais) des mots clés courants pour Wikimedia
  const EN_DICTIONARY: Record<string, string> = {
    "rencontre": "meeting",
    "gouvernement": "government",
    "chancelier": "chancellor",
    "president": "president",
    "guerre": "war",
    "paix": "peace",
    "accord": "agreement",
    "climat": "climate",
    "manifestation": "protest",
    "election": "election",
    "economie": "economy"
  };

  const englishWords = words.map(w => EN_DICTIONARY[w] || w);
  if (englishWords.join(" ") !== baseQuery) {
    queries.add(englishWords.slice(0, 6).join(" "));
  }

  // 4. Mots clés essentiels seuls (sujet principal heuristique)
  if (words.length > 3) {
    queries.add(`${words[0]} ${words[1]}`);
  }

  return Array.from(queries);
}

