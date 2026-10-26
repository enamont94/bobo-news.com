export type StructuredSection = {
  heading: string;
  content: string;
};

export type StructuredArticleContent = {
  title: string;
  excerpt: string;
  introduction: string;
  sections: StructuredSection[];
  keyTakeaways: string[];
  conclusion: string | null;
};

export type NormalizedStructuredContent = {
  data: StructuredArticleContent;
  content: string;
  sectionsJson: string;
};

export function cleanGeneratedText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/```(?:json|markdown|md|text)?/gi, "")
    .replace(/```/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanHeading(value: unknown): string {
  return cleanGeneratedText(value)
    .replace(/^#{1,6}\s*/g, "")
    .replace(/^[-*+]\s*/g, "")
    .replace(/[.!?]+$/g, "")
    .trim();
}

export function cleanParagraph(value: unknown): string {
  return cleanGeneratedText(value)
    .replace(/^#{1,6}\s*/g, "")
    .replace(/^[-*+]\s*/g, "")
    .trim();
}

/** Comme cleanParagraph, mais garde les sauts de paragraphe (texte des sections). */
export function cleanBody(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r/g, "").split(/\n\s*\n|\n(?=\S)/).map(cleanParagraph).filter(Boolean).join("\n\n");
}

export function cleanExcerpt(value: unknown, fallback: string): string {
  const source = cleanParagraph(value) || cleanParagraph(fallback);
  return truncateAtSentence(source, 320);
}

export function cleanTakeaway(value: unknown): string {
  return cleanParagraph(value)
    .replace(/^À\s*retenir\s*:?[\s-]*/i, "")
    .replace(/^a\s+retenir\s*:?[\s-]*/i, "")
    .trim();
}

export function normalizeForComparison(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncateAtSentence(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text.trim();
  const shortened = text.slice(0, maxLength);
  const lastSentence = Math.max(shortened.lastIndexOf("."), shortened.lastIndexOf("!"), shortened.lastIndexOf("?"));
  if (lastSentence > maxLength * 0.6) return shortened.slice(0, lastSentence + 1).trim();
  const lastSpace = shortened.lastIndexOf(" ");
  return (lastSpace > 0 ? shortened.slice(0, lastSpace) : shortened).trim();
}

export function extractJsonObject(value: string): string | null {
  const source = value.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "");
  const start = source.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) return source.slice(start, index + 1);
  }
  return null;
}

export function normalizeStructuredArticleResponse(
  raw: string,
  fallback: { title: string; excerpt: string; content: string },
): NormalizedStructuredContent | null {
  const json = extractJsonObject(raw);
  let parsed: Record<string, unknown> = {};
  if (json) {
    try {
      parsed = JSON.parse(json) as Record<string, unknown>;
    } catch {
      return null;
    }
  } else {
    // Les anciens articles peuvent contenir du Markdown brut. On les traite
    // comme un contenu legacy afin que la migration puisse les normaliser.
    parsed = { content: raw };
  }

  const title = cleanHeading(parsed.title) || cleanHeading(fallback.title);
  const sourceContent = typeof parsed.content === "string" && parsed.content.trim()
    ? parsed.content
    : fallback.content;
  const parsedSections = Array.isArray(parsed.sections) ? parsed.sections : [];
  const sections = parsedSections
    .map((section) => {
      if (!section || typeof section !== "object") return null;
      const record = section as Record<string, unknown>;
      const heading = cleanHeading(record.heading);
      const content = cleanBody(record.content);
      return heading && content ? { heading, content } : null;
    })
    .filter((section): section is StructuredSection => Boolean(section));

  const legacy = sections.length === 0 ? parseLegacyContent(sourceContent) : null;
  const introduction = cleanBody(parsed.introduction) || legacy?.introduction || firstParagraph(sourceContent);
  const normalizedSections = sections.length >= 2 ? sections : legacy?.sections ?? buildFallbackSections(sourceContent, introduction);
  const rawTakeaways = Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways : [];
  const keyTakeaways = uniqueTakeaways(rawTakeaways.map(cleanTakeaway), title, introduction);
  const legacyTakeaways = legacy?.keyTakeaways ?? [];
  const fallbackTakeaways = uniqueTakeaways(
    legacyTakeaways.length >= 3 ? legacyTakeaways : deriveTakeaways(normalizedSections, introduction),
    title,
    introduction,
  );
  const finalTakeaways = (keyTakeaways.length >= 3 ? keyTakeaways : fallbackTakeaways).slice(0, 5);
  const conclusion = cleanBody(parsed.conclusion) || legacy?.conclusion || null;
  const excerpt = cleanExcerpt(parsed.excerpt, fallback.excerpt || introduction);

  if (!title || !excerpt || !introduction || normalizedSections.length < 2 || finalTakeaways.length < 3) return null;
  if (hasForbiddenStructure(title, excerpt, introduction, normalizedSections, finalTakeaways, conclusion)) return null;

  const data: StructuredArticleContent = { title, excerpt, introduction, sections: normalizedSections, keyTakeaways: finalTakeaways, conclusion };
  return { data, content: renderArticleMarkdown(data), sectionsJson: JSON.stringify(toLegacySections(data)) };
}

function parseLegacyContent(content: string) {
  const lines = content.replace(/\r/g, "").split("\n").filter((line) => {
    const normalized = normalizeForComparison(line);
    return normalized !== "a retenir" && normalized !== "a retenir :";
  });
  const blocks: Array<{ heading: string | null; paragraphs: string[] }> = [];
  let current: { heading: string | null; paragraphs: string[] } = { heading: null, paragraphs: [] };
  for (const line of lines) {
    const heading = line.match(/^\s*#{1,6}\s+(.+?)\s*$/);
    if (heading) {
      if (current.paragraphs.length) blocks.push(current);
      current = { heading: cleanHeading(heading[1]), paragraphs: [] };
    } else if (line.trim()) {
      current.paragraphs.push(cleanParagraph(line));
    }
  }
  if (current.paragraphs.length) blocks.push(current);
  const introBlock = blocks.find((block) => !block.heading || /introduction|intro/i.test(block.heading));
  const introduction = introBlock?.paragraphs.join("\n\n") || firstParagraph(content);
  const sections = blocks
    .filter((block) => block !== introBlock && block.heading && !/à\s*retenir|a\s*retenir|conclusion/i.test(block.heading))
    .map((block) => ({ heading: block.heading!, content: block.paragraphs.join("\n\n") }))
    .filter((section) => section.content.length >= 40);
  const takeawayBlock = blocks.find((block) => block.heading && /à\s*retenir|a\s*retenir/i.test(block.heading));
  const keyTakeaways = takeawayBlock?.paragraphs.map(cleanTakeaway).filter(Boolean) ?? [];
  const conclusionBlock = blocks.find((block) => block.heading && /conclusion/i.test(block.heading));
  return { introduction, sections, keyTakeaways, conclusion: conclusionBlock?.paragraphs.join("\n\n") || null };
}

function buildFallbackSections(content: string, introduction: string): StructuredSection[] {
  const paragraphs = content.split(/\n{2,}/).map(cleanParagraph).filter((paragraph) => paragraph.length >= 40);
  const rest = paragraphs.filter((paragraph) => normalizeForComparison(paragraph) !== normalizeForComparison(introduction));
  return [
    { heading: "Les faits principaux", content: rest.slice(0, 2).join("\n\n") || introduction },
    { heading: "Le contexte", content: rest.slice(2, 5).join("\n\n") || rest[0] || introduction },
  ];
}

function firstParagraph(content: string) { return cleanParagraph(content.split(/\n{2,}/)[0] || content); }
function deriveTakeaways(sections: StructuredSection[], introduction: string) {
  const candidates = sections.flatMap((section) => {
    const sentences = section.content.match(/[^.!?]+[.!?](?:\s|$)/g)?.map((sentence) => sentence.trim()) ?? [];
    return sentences.length > 1 ? [sentences[0], sentences[1]] : [firstSentence(section.content)];
  });
  return [introduction, ...candidates].filter((value) => value.length >= 40).slice(0, 5);
}
function firstSentence(value: string) { const match = value.match(/^.*?[.!?](?:\s|$)/); return (match?.[0] ?? value).trim(); }

function uniqueTakeaways(values: string[], title: string, introduction: string) {
  const titleKey = normalizeForComparison(title);
  const introKey = normalizeForComparison(introduction);
  const seen = new Set<string>();
  return values.filter((value) => {
    const cleaned = cleanTakeaway(value);
    const key = normalizeForComparison(cleaned);
    if (!cleaned || key.length < 35 || key === titleKey || key === introKey || key.includes(titleKey) || titleKey.includes(key) || seen.has(key)) return false;
    seen.add(key);
    return /[.!?]$/.test(cleaned);
  });
}

function hasForbiddenStructure(title: string, excerpt: string, introduction: string, sections: StructuredSection[], takeaways: string[], conclusion: string | null) {
  const fields = [title, excerpt, introduction, ...sections.flatMap((section) => [section.heading, section.content]), ...takeaways, conclusion ?? ""];
  return fields.some((field) => /#{3,}|<\/?[a-z][^>]*>|```|\{\s*"/.test(field));
}

// Intertitres « scolaires » : jamais affiches (le texte de la section reste).
const GENERIC_HEADINGS = new Set([
  "introduction", "conclusion", "en conclusion", "pour conclure", "en resume", "resume", "en bref", "synthese", "bilan",
  "l essentiel", "a retenir", "ce qu il faut retenir", "points cles", "les faits", "faits", "les faits marquants",
  "faits marquants", "faits principaux", "les faits principaux", "contexte", "le contexte", "contexte et antecedents",
  "antecedents", "acteurs et reactions", "les acteurs", "reactions", "les reactions", "enjeux", "les enjeux",
  "enjeux et consequences", "consequences", "ce qui reste incertain", "incertitudes", "suite a surveiller",
  "a surveiller", "la suite", "et maintenant", "prochaines etapes", "les prochaines etapes", "perspective", "perspectives", "analyse",
]);

// Intertitre composé uniquement de mots « de plan » (« Introduction et contexte »,
// « Synthèse et conclusion générale », « Perspectives et points à surveiller »…).
const OUTLINE_WORDS = new Set(("introduction intro contexte conclusion conclure generale general synthese resume bref bilan essentiel retenir "
  + "faits fait principaux principales marquants details detail cles cle chiffres analyse decryptage enjeux enjeu consequences consequence "
  + "impact impacts court long moyen terme reactions reaction acteurs officiels officielles public perspectives perspective points point "
  + "surveiller suivre suite prochaines etapes antecedents historique situation actuelle incertitudes incertain reste savoir "
  + "ce qu il faut quoi et ou les le la l des du de d a en pour aller plus loin").split(" "));

function isOutlineKey(key: string) {
  const words = key.split(" ").filter(Boolean);
  return words.length > 0 && words.length <= 8 && words.every((word) => OUTLINE_WORDS.has(word));
}

export function isGenericHeading(value: string) {
  const key = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^[\s\d.)\-–—:]+/, "").replace(/[’'`]/g, " ")
    .replace(/[^a-z0-9 ]+/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return GENERIC_HEADINGS.has(key) || isOutlineKey(key);
}

const OPENING_TICS: RegExp[] = [
  /^(?:en conclusion|pour conclure|en somme|en résumé|en resume|en définitive|en definitive|au final|en fin de compte|pour résumer|pour resumer|in fine)\s*,\s*/i,
  /^(?:il est (?:important|essentiel|crucial|intéressant|interessant) de (?:noter|souligner|rappeler|préciser|preciser|mentionner) que)\s+/i,
  /^(?:il convient de (?:noter|souligner|rappeler|préciser|preciser) que)\s+/i,
  /^(?:il est à noter que|il est a noter que|force est de constater que|notons que|soulignons que|rappelons que)\s+/i,
  /^(?:dans l'ensemble|dans l’ensemble|globalement)\s*,\s*/i,
];

/** Retire les tics d'ecriture automatique en debut de phrase (« En conclusion, », « Il est important de noter que »). */
export function removeOpeningTics(paragraph: string) {
  return paragraph.split(/(?<=[.!?…])\s+(?=\S)/u).map((sentence) => {
    let result = sentence;
    for (const pattern of OPENING_TICS) {
      if (pattern.test(result)) {
        result = result.replace(pattern, "").replace(/^(\s*[«"“(]?\s*)(\p{Ll})/u, (_, prefix: string, letter: string) => `${prefix}${letter.toLocaleUpperCase("fr-FR")}`);
      }
    }
    return result;
  }).join(" ");
}

function renderParagraphs(value: string) {
  return value.split(/\n{2,}/).map((paragraph) => removeOpeningTics(paragraph.trim())).filter(Boolean).join("\n\n");
}

function renderArticleMarkdown(data: StructuredArticleContent) {
  const parts = [
    renderParagraphs(data.introduction),
    ...data.sections.flatMap((section) => [isGenericHeading(section.heading) ? "" : `## ${section.heading}`, renderParagraphs(section.content)]),
    // La chute se lit a la suite, sans intertitre « Conclusion ».
    data.conclusion ? renderParagraphs(data.conclusion) : "",
  ];
  return parts.filter(Boolean).join("\n\n").trim();
}

function toLegacySections(data: StructuredArticleContent) {
  return { context: data.introduction, facts: data.keyTakeaways, perspective: data.sections.map((section) => `## ${section.heading}\n\n${section.content}`).join("\n\n"), takeaway: data.keyTakeaways, introduction: data.introduction, sections: data.sections, keyTakeaways: data.keyTakeaways, conclusion: data.conclusion };
}

/**
 * Un article stocke a-t-il besoin d'etre restructure ? Le corps (`content`)
 * contient normalement des intertitres « ## » (rendu de renderArticleMarkdown) :
 * ils ne sont pas une anomalie. Seuls les restes de Markdown brut (```, **,
 * liens) ou une structure absente justifient une reprise par le LLM.
 */
export function hasMalformedStructuredContent(row: {
  title?: string | null;
  excerpt?: string | null;
  content?: string | null;
  sections_json?: string | null;
  introduction?: string | null;
  key_takeaways_json?: string | null;
}) {
  const shortFields = [row.title, row.excerpt, row.introduction, row.key_takeaways_json].filter(Boolean).join("\n");
  if (/```|#{2,6}\s|\*\*|\[[^\]]+\]\([^\)]+\)/.test(shortFields)) return true;
  if (/```|\*\*|\[[^\]]+\]\([^\)]+\)/.test(row.content ?? "")) return true;
  if (!row.sections_json || !row.introduction || !row.key_takeaways_json) return true;
  try {
    const parsed = JSON.parse(row.sections_json) as Record<string, unknown>;
    const takeaways = JSON.parse(row.key_takeaways_json) as unknown;
    return !Array.isArray(parsed.sections) || !Array.isArray(takeaways) || takeaways.length < 3;
  } catch {
    return true;
  }
}
