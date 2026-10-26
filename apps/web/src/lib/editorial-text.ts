/**
 * Mise en forme journalistique du texte des articles, appliquée à l'affichage
 * (donc à tous les articles, anciens comme nouveaux) :
 * - suppression des intertitres « scolaires » (Introduction, Conclusion,
 *   Contexte, Les faits marquants, En résumé…) : le texte reste, seul
 *   l'intertitre générique disparaît ;
 * - suppression des encadrés « À retenir » placés dans le corps ;
 * - suppression des tics d'écriture automatique en début de phrase
 *   (« En conclusion, », « Il est important de noter que »…) ;
 * - suppression des paragraphes répétés mot pour mot.
 * Les intertitres informatifs propres au sujet sont conservés.
 */

const GENERIC_HEADINGS = new Set([
  "introduction", "intro", "conclusion", "en conclusion", "pour conclure", "conclusion et perspectives",
  "en resume", "resume", "en bref", "synthese", "bilan", "le bilan", "l essentiel", "essentiel",
  "a retenir", "ce qu il faut retenir", "a retenir tout de suite", "points cles", "les points cles", "ce qu il faut savoir",
  "les faits", "faits", "les faits marquants", "faits marquants", "faits principaux", "les faits principaux", "le deroulement des faits",
  "contexte", "le contexte", "contexte et antecedents", "contexte et enjeux", "antecedents", "les antecedents",
  "acteurs et reactions", "les acteurs", "reactions", "les reactions", "acteurs",
  "enjeux", "les enjeux", "enjeux et consequences", "consequences", "les consequences", "enjeux et perspectives",
  "ce qui reste incertain", "incertitudes", "les incertitudes", "zones d ombre",
  "suite a surveiller", "a surveiller", "ce qu il faut surveiller", "la suite", "et maintenant", "et apres", "prochaines etapes", "les prochaines etapes",
  "perspective", "perspectives", "analyse", "notre analyse", "decryptage", "details", "les details", "informations cles", "en savoir plus",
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

/** Libellés retirés lorsqu'ils ouvrent un paragraphe (« Conclusion : … »). */
const INLINE_LABELS = new Set(["introduction", "conclusion", "en conclusion", "en resume", "resume", "contexte", "le contexte", "a retenir", "en bref", "synthese"]);

/** Blocs à supprimer entièrement (intertitre + contenu) : listes de rappel. */
const DROPPED_BLOCKS = new Set(["a retenir", "ce qu il faut retenir", "a retenir tout de suite", "points cles", "les points cles", "en bref", "l essentiel", "essentiel", "en resume", "resume", "synthese"]);

// Tournures d'ouverture typiques des textes générés, retirées en début de phrase.
const OPENING_TICS: RegExp[] = [
  /^(?:en conclusion|pour conclure|en somme|en résumé|en resume|en définitive|en definitive|au final|en fin de compte|pour résumer|pour resumer|in fine)\s*,\s*/i,
  /^(?:il est (?:important|essentiel|crucial|intéressant|interessant) de (?:noter|souligner|rappeler|préciser|preciser|mentionner) que)\s+/i,
  /^(?:il convient de (?:noter|souligner|rappeler|préciser|preciser) que)\s+/i,
  /^(?:il est à noter que|il est a noter que|force est de constater que|notons que|soulignons que|rappelons que)\s+/i,
  /^(?:dans l'ensemble|dans l’ensemble|globalement)\s*,\s*/i,
];

export function normalizeHeadingKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/^[\s\d.)\-–—:]+/, "")
    .replace(/[’'`]/g, " ")
    .replace(/[^a-z0-9 ]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function isGenericHeading(value: string) {
  const key = normalizeHeadingKey(value);
  return GENERIC_HEADINGS.has(key) || isOutlineKey(key);
}

function capitalizeFirst(value: string) {
  return value.replace(/^(\s*[«"“(]?\s*)(\p{Ll})/u, (_, prefix: string, letter: string) => `${prefix}${letter.toLocaleUpperCase("fr-FR")}`);
}

/** Retire les tics d'ouverture au début de chaque phrase d'un paragraphe. */
export function removeOpeningTics(paragraph: string) {
  const sentences = paragraph.split(/(?<=[.!?…])\s+(?=\S)/u);
  return sentences
    .map((sentence) => {
      let result = sentence;
      for (const pattern of OPENING_TICS) {
        if (pattern.test(result)) {
          result = capitalizeFirst(result.replace(pattern, ""));
        }
      }
      return result;
    })
    .join(" ");
}

/** Découpe un pavé de texte (paragraphes fusionnés) en paragraphes de 2 à 4 phrases. */
export function splitLongParagraph(paragraph: string, maxLength = 700) {
  if (paragraph.length <= maxLength) return [paragraph];
  const sentences = paragraph.split(/(?<=[.!?…»])\s+(?=[«"“A-ZÀ-ÖØ-Ý0-9])/u);
  if (sentences.length < 4) return [paragraph];
  const chunks: string[] = [];
  let current = "";
  let count = 0;
  for (const sentence of sentences) {
    if (current && (count >= 4 || (count >= 2 && current.length + sentence.length > 480))) {
      chunks.push(current.trim());
      current = "";
      count = 0;
    }
    current += `${current ? " " : ""}${sentence}`;
    count += 1;
  }
  if (current.trim()) {
    // Une dernière phrase isolée rejoint le paragraphe précédent.
    if (count === 1 && chunks.length) chunks[chunks.length - 1] += ` ${current.trim()}`;
    else chunks.push(current.trim());
  }
  return chunks;
}

export function cleanEditorialMarkdown(markdown: string) {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const output: string[] = [];
  let dropping = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const heading = trimmed.match(/^#{1,6}\s+(.+?)\s*#*$/) ?? trimmed.match(/^\*\*([^*]{2,60})\*\*\s*:?$/);
    if (heading) {
      const key = normalizeHeadingKey(heading[1]);
      dropping = DROPPED_BLOCKS.has(key);
      if (GENERIC_HEADINGS.has(key) || isOutlineKey(key)) continue;
      output.push(rawLine);
      continue;
    }
    // Intertitre « Conclusion : » collé en tête de paragraphe.
    const inlineLabel = trimmed.match(/^(?:\*\*)?([^:*]{3,40})(?:\*\*)?\s*:\s+(.{20,})$/);
    if (inlineLabel && INLINE_LABELS.has(normalizeHeadingKey(inlineLabel[1]))) {
      if (DROPPED_BLOCKS.has(normalizeHeadingKey(inlineLabel[1]))) continue;
      output.push(capitalizeFirst(inlineLabel[2]));
      continue;
    }
    if (dropping) continue;
    output.push(rawLine);
  }

  const seen = new Set<string>();
  const paragraphs = output.join("\n").split(/\n{2,}/).map((block) => {
    const value = block.trim();
    if (!value || /^(?:#|[-*] |\d+[.)] |>|!\[)/.test(value)) return value;
    return splitLongParagraph(removeOpeningTics(value)).join("\n\n");
  }).flatMap((block) => block.split(/\n{2,}/)).filter((block) => {
    if (!block) return false;
    if (/^#/.test(block)) return true;
    const key = normalizeHeadingKey(block);
    if (key.length > 60 && seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Un intertitre sans texte derrière (bloc supprimé) n'a pas lieu d'être.
  const compact = paragraphs.filter((block, index) => !(/^#/.test(block) && (index === paragraphs.length - 1 || /^#/.test(paragraphs[index + 1] ?? ""))));
  return compact.join("\n\n").trim();
}

// Mots qui ne prennent pas de majuscule après « : » dans un titre français.
const LOWER_AFTER_COLON = new Set(["un", "une", "le", "la", "les", "l", "des", "du", "de", "d", "ce", "cet", "cette", "ces", "son", "sa", "ses", "leur", "leurs",
  "quand", "comment", "pourquoi", "ce", "qui", "quoi", "où", "ou", "et", "mais", "entre", "après", "avant", "vers", "pour", "sans", "avec", "face", "nouvelle", "nouveau", "nouvelles", "nouveaux"]);

/**
 * Typographie française des titres : pas de « Title Case » à l'anglaise
 * (« Une Carrière Exemplaire » → « une carrière exemplaire ») ni de majuscule
 * de convenance après les deux-points. Les noms propres placés avant « : »
 * ne sont jamais touchés.
 */
export function frenchTitleCase(title: string) {
  const match = title.match(/^(.*?\S)\s*:\s+(.+)$/u);
  const head = match ? match[1] : "";
  let tail = match ? match[2] : title;
  const words = tail.split(/\s+/);
  const capitalized = words.filter((word) => /^\p{Lu}\p{Ll}/u.test(word)).length;
  // Toute la seconde partie en majuscules initiales : titre à l'anglaise.
  if (words.length >= 3 && capitalized === words.length) {
    tail = words.map((word, index) => (index === 0 && !match ? word : word.toLocaleLowerCase("fr-FR"))).join(" ");
  }
  if (!match) return tail;
  const first = tail.match(/^(\p{L}+)([’']?)/u);
  if (first && LOWER_AFTER_COLON.has(first[1].toLocaleLowerCase("fr-FR"))) {
    tail = tail.charAt(0).toLocaleLowerCase("fr-FR") + tail.slice(1);
  }
  return `${head} : ${tail}`;
}
