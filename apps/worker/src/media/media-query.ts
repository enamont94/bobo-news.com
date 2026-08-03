const STOPWORDS = new Set(["le", "la", "les", "un", "une", "des", "de", "du", "d", "et", "ou", "à", "a", "au", "aux", "en", "dans", "sur", "pour", "avec", "par", "ce", "cette", "qui", "que", "son", "sa", "ses", "the", "of", "and"]);

// Titles carry a lot of analytical/meta vocabulary ("analyse", "enjeux",
// "polemique"...) that describes the article's angle, not anything a photo
// could show. Google Images tends to answer literal multi-clause titles with
// unrelated documents/charts/screenshots rather than editorial photos, so
// these are stripped when building the visual search query.
const ABSTRACT_WORDS = new Set([
  "analyse", "analyses", "bilan", "debat", "polemique", "controverse", "interrogations",
  "strategie", "perspectives", "enjeux", "defi", "defis", "transition", "gestion",
  "crise", "mobilisation", "dossier", "affaire", "alerte", "cri", "alarme", "situation",
  "tension", "tensions", "impact", "consequence", "consequences", "questionnement",
  "reflexion", "temoignage", "temoignages", "annonce", "declaration", "reaction",
  "reactions", "point", "focus", "regard", "decryptage", "eclairage", "explication",
  "explications", "coup", "gueule", "face", "entre", "apres", "avant", "vers", "sous",
  "autour", "concernant", "sujet", "propos", "cadre", "suite", "cours", "sein",
  "signe", "risques", "risque", "critique", "critiques", "feu", "quoi",
]);

function normalizeWords(s: string): string[] {
  return s
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9À-ÿ\s-]/g, " ")
    .toLowerCase().split(/\s+/)
    .filter((term) => term.length > 2 && !STOPWORDS.has(term));
}

export function buildMediaQuery(title: string, category?: string): string {
  // French headlines are conventionally "Subject : detail/angle" — the part
  // before the colon/dash is almost always the concrete, photographable
  // subject (an event, a person, a place), so it anchors the query.
  const [subjectPart, ...restParts] = title.split(/[:–—-]/);
  const subjectTerms = normalizeWords(subjectPart ?? title);
  const restTerms = normalizeWords(restParts.join(" ")).filter((t) => !ABSTRACT_WORDS.has(t));

  const terms = [...new Set([...subjectTerms, ...restTerms])].slice(0, 6);
  if (terms.length < 2 && category) terms.push(...normalizeWords(category));
  return terms.slice(0, 6).join(" ");
}

export function normalizeMediaQuery(query: string): string {
  return [...new Set(query.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((x) => x && !STOPWORDS.has(x)))]
    .sort().join("-");
}

export async function hashMediaQuery(query: string): Promise<string> {
  const bytes = new TextEncoder().encode(normalizeMediaQuery(query));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
