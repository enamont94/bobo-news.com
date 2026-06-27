const htmlEntities: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  laquo: "«",
  lt: "<",
  nbsp: " ",
  quot: "\"",
  raquo: "»",
};

export function decodeHtmlEntities(text?: string | null) {
  if (!text) return "";

  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
      const normalized = entity.toLowerCase();

      if (normalized.startsWith("#x")) {
        const codePoint = Number.parseInt(normalized.slice(2), 16);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }

      if (normalized.startsWith("#")) {
        const codePoint = Number.parseInt(normalized.slice(1), 10);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }

      return htmlEntities[normalized] ?? match;
    });
}

export function stripHtml(text?: string | null) {
  return decodeHtmlEntities(text)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
}

export function normalizeWhitespace(text?: string | null) {
  return (text ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeForComparison(text: string) {
  return normalizeWhitespace(stripHtml(text))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function removeDuplicatedTitle(title?: string | null, description?: string | null) {
  const cleanTitle = cleanArticleText(title);
  let cleanDescription = cleanArticleText(description);

  if (!cleanTitle || !cleanDescription) return cleanDescription;

  const comparableTitle = normalizeForComparison(cleanTitle);
  let comparableDescription = normalizeForComparison(cleanDescription);

  while (comparableTitle && comparableDescription.startsWith(comparableTitle)) {
    cleanDescription = normalizeWhitespace(cleanDescription.slice(cleanTitle.length).replace(/^[-–—:|,.\s]+/, ""));
    comparableDescription = normalizeForComparison(cleanDescription);
  }

  if (comparableTitle === comparableDescription) return "";

  return cleanDescription;
}

export function cleanArticleText(text?: string | null) {
  return normalizeWhitespace(stripHtml(text))
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([«(])\s+/g, "$1")
    .replace(/\s+([»)])/g, "$1")
    .replace(/\s+-\s+$/g, "")
    .trim();
}

export const cleanText = cleanArticleText;

export function createCleanExcerpt(title: string, description?: string | null, fallback = "") {
  const withoutTitle = removeDuplicatedTitle(title, description);
  const fallbackText = removeDuplicatedTitle(title, fallback) || cleanArticleText(fallback);
  const base = withoutTitle && withoutTitle.length >= 60 ? withoutTitle : fallbackText || withoutTitle;
  const cleaned = cleanArticleText(base);

  if (cleaned.length <= 180) return cleaned;

  const slice = cleaned.slice(0, 181);
  const boundary = Math.max(slice.lastIndexOf("."), slice.lastIndexOf("!"), slice.lastIndexOf("?"), slice.lastIndexOf(";"));
  const clipped = boundary >= 140 ? slice.slice(0, boundary + 1) : slice.slice(0, 177).replace(/\s+\S*$/, "");

  return `${normalizeWhitespace(clipped).replace(/[,.!?;:]+$/, "")}...`;
}
