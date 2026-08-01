const STOP_WORDS = new Set([
  "le", "la", "les", "un", "une", "des", "de", "du", "d", "et", "ou", "a", "à", "au", "aux",
  "en", "dans", "sur", "pour", "face", "après", "avant", "entre", "vers", "chez", "par", "avec",
  "son", "sa", "ses", "ce", "cette", "qui", "que", "plus", "sans", "sous", "leurs", "leur",
  "the", "and", "of", "to", "in", "on", "for",
]);

export function buildImageQuery(topic: string): string {
  return topic
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .map((word) => word.toLowerCase())
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
    .slice(0, 8)
    .join(" ");
}

export function buildFallbackQuery(topic: string): string {
  return buildImageQuery(topic).split(/\s+/).slice(0, 4).join(" ");
}
