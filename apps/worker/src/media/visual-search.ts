/**
 * Recherche de photos libres guidée par la lecture de l'article (brief du LLM).
 *
 * Le moteur v5 devinait le sujet par expressions régulières (« Frénésie avant
 * Noël » → « Cool Frénésie ») et posait jusqu'à sept requêtes étroites. Ici :
 *   1. les sujets nommés par le brief sont résolus en une requête Wikipédia ;
 *   2. Commons est interrogé par identifiant Wikidata (« représente X »), puis par nom ;
 *   3. à défaut, des scènes concrètes décrites par le brief (photo de contexte).
 * Ordre de choix : événement, archive du sujet, contexte. Les droits sont un prérequis ;
 * le contrôle des pixels reste obligatoire ensuite (reviewPhoto).
 */
import { hasReusableLicense } from "./photo-rights";
import { isUsablePhoto } from "./article-image-pipeline";
import { normalizeWords } from "./photo-retrofit";
import { NOT_A_PHOTO, commonsCategoryPhotos, photoYearOf, searchCommons, searchOpenverse, type Fetcher, type PhotoCandidate, type PhotoQuery, type PhotoScore } from "./photo-engine";

/** `people` : personnes nommées dans le titre ; cherchées seulement si elles ont une page Wikipédia (jamais un anonyme). */
export type PhotoPlan = { people?: string[]; subjects: string[]; scenes: string[] };

/** Une personnalité nommée dans le titre passe avant tout autre sujet, quoi que propose le modèle. */
export function planFromBrief(title: string, brief: { people: string[]; photoSubjects?: string[]; photoScenes?: string[] }): PhotoPlan {
  const headline = ` ${normalizeWords(title)} `;
  const position = (name: string) => { const surname = normalizeWords(name).split(" ").at(-1) ?? ""; return surname.length > 2 ? headline.indexOf(` ${surname} `) : -1; };
  const people = brief.people.map((name) => name.replace(/\s*[(,–].*$/, "").trim()).filter((name) => name.includes(" ") && position(name) >= 0).sort((a, b) => position(a) - position(b)).slice(0, 2);
  const known = new Set(people.map((name) => normalizeWords(name)));
  return { people, subjects: (brief.photoSubjects ?? []).filter((name) => !known.has(normalizeWords(name))), scenes: brief.photoScenes ?? [] };
}
export type FoundPhoto = { candidate: PhotoCandidate; score: PhotoScore; level: "event" | "archive" | "context"; subject: string };

const EVENT_DAYS = 3;
const MAX_AGE_YEARS = 12;
const words = (value: string) => normalizeWords(value).split(" ").filter((word) => word.length > 2);
const haystack = (candidate: PhotoCandidate) => ` ${normalizeWords([candidate.title, candidate.description ?? "", (candidate.categories ?? []).join(" ")].join(" "))} `;
const cites = (candidate: PhotoCandidate, name: string) => { const text = haystack(candidate); const list = words(name.replace(/\s*\([^)]*\)$/, "")); return list.length > 0 && list.every((word) => text.includes(` ${word} `)); };

type WikiPages = { query?: { normalized?: Array<{ from: string; to: string }>; redirects?: Array<{ from: string; to: string }>; pages?: Record<string, { title?: string; missing?: string; pageprops?: { wikibase_item?: string; disambiguation?: string } }> } };

/** Titres Wikipédia → identifiants Wikidata, en une seule requête. Page absente ou homonymie : ignorée. */
export async function resolveSubjects(names: string[], fetcher: Fetcher): Promise<Array<{ name: string; title: string; qid: string | null }>> {
  if (!names.length) return [];
  const url = new URL("https://fr.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({ action: "query", titles: names.join("|"), redirects: "1", prop: "pageprops", ppprop: "wikibase_item|disambiguation", format: "json", origin: "*" }).toString();
  const data = await fetcher(url.toString()) as WikiPages;
  const pages = Object.values(data.query?.pages ?? {});
  const follow = (name: string) => { let value = name; for (const step of [...(data.query?.normalized ?? []), ...(data.query?.redirects ?? [])]) if (step.from === value) value = step.to; return value; };
  return names.map((name) => {
    const page = pages.find((item) => item.title === follow(name));
    const usable = page && page.missing === undefined && page.pageprops?.disambiguation === undefined ? page : null;
    return { name, title: usable?.title ?? name, qid: usable?.pageprops?.wikibase_item ?? null };
  });
}

/** Titre citant plusieurs personnes (« X & Y », « X et Y », « X with Y ») : un portrait seul passe devant. */
const SHARED = /\s(?:&|et|and|with|avec|mit|y|e)\s/i;

function rate(candidate: PhotoCandidate, level: FoundPhoto["level"], articleDate: string): PhotoScore {
  const year = photoYearOf(candidate); const now = Number(articleDate.slice(0, 4));
  const age = year === null ? null : Math.max(0, now - year);
  const breakdown = {
    entity: level === "context" ? 20 : 30, event: level === "event" ? 25 : level === "archive" ? 18 : 15,
    freshness: level === "event" ? 20 : age === null ? 8 : Math.max(6, 18 - age),
    quality: candidate.width >= 2400 ? 10 : candidate.width >= 1600 ? 8 : 6, source: candidate.provider === "wikimedia-commons" ? 9 : 7,
    framing: candidate.width / candidate.height >= 1.3 && candidate.width / candidate.height <= 1.9 ? 5 : 2,
    solo: level !== "context" && SHARED.test(candidate.title) ? -8 : 0,
  };
  const label = level === "event" ? `Photo prise le ${candidate.takenAt!.slice(0, 10).split("-").reverse().join("/")}` : level === "context" ? "Photo d'illustration" : year ? `Photo d'archive (${year})` : "Photo d'archive";
  return { eligible: true, total: Object.values(breakdown).reduce((sum, value) => sum + value, 0), breakdown, reasons: [level], archive: level !== "event", label, photoYear: year };
}

export async function searchPhotos(article: { publishedAt?: string | null }, plan: PhotoPlan, fetcher: Fetcher, options: { exclude?: Set<string>; enough?: number } = {}): Promise<{ photos: FoundPhoto[]; trace: string[]; technical: boolean }> {
  const trace: string[] = []; const photos: FoundPhoto[] = []; const seen = new Set<string>(options.exclude ?? []);
  const enough = options.enough ?? 5; let technical = false;
  const date = (article.publishedAt && !Number.isNaN(Date.parse(article.publishedAt.replace(" ", "T"))) ? new Date(article.publishedAt.replace(" ", "T")) : new Date()).toISOString().slice(0, 10);
  const keep = (candidates: PhotoCandidate[], subject: string, kind: "subject" | "context") => {
    let kept = 0;
    for (const candidate of candidates) {
      if (seen.has(candidate.imageUrl)) continue;
      seen.add(candidate.imageUrl);
      if (!hasReusableLicense(candidate) || !isUsablePhoto(candidate, true) || NOT_A_PHOTO.test(haystack(candidate))) continue;
      const taken = candidate.takenAt ? Date.parse(candidate.takenAt.slice(0, 10)) : Number.NaN;
      const sameDays = Number.isFinite(taken) && Math.abs(taken - Date.parse(date)) <= EVENT_DAYS * 86_400_000;
      const year = photoYearOf(candidate);
      if (year !== null && Number(date.slice(0, 4)) - year > MAX_AGE_YEARS) continue;
      if (kind === "subject" && !candidate.depicts?.length && !cites(candidate, subject)) continue;
      // La date seule ne prouve rien : une photo du même jour doit aussi nommer le sujet.
      const level = kind === "context" ? "context" : sameDays && cites(candidate, subject) ? "event" : "archive";
      // Deux photos au plus par scène : cinq contrôles couvrent ainsi plusieurs idées.
      if (kind === "context" && kept >= 2) break;
      photos.push({ candidate, score: rate(candidate, level, date), level, subject }); kept++;
    }
    return kept;
  };
  const ask = async (name: string, search: () => Promise<PhotoCandidate[]>, subject: string, kind: "subject" | "context") => {
    try { const found = await search(); trace.push(`${name} : ${found.length} résultats, ${keep(found, subject, kind)} utilisables`); }
    catch (error) {
      if (/BUDGET/.test(String(error))) throw error;
      technical = true; trace.push(`${name} : panne ${String((error as Error)?.message ?? error).slice(0, 50)}`);
    }
  };
  const query = (text: string, tier: PhotoQuery["tier"], depicts?: string): PhotoQuery => ({ query: text, lang: "mul", tier, depicts });
  try {
    let subjects: Awaited<ReturnType<typeof resolveSubjects>> = [];
    const people = plan.people ?? []; const names = [...people, ...plan.subjects].slice(0, 4);
    try { subjects = (await resolveSubjects(names, fetcher)).filter((item) => item.qid || !people.includes(item.name)); }
    catch (error) { if (/BUDGET/.test(String(error))) throw error; technical = true; subjects = names.filter((name) => !people.includes(name)).map((name) => ({ name, title: name, qid: null })); trace.push("wikipédia : panne"); }
    for (const subject of subjects.slice(0, 2)) {
      if (photos.length >= enough) break;
      if (subject.qid) await ask(`catégorie « ${subject.title} »`, () => commonsCategoryPhotos(subject.qid!, query(`category:${subject.qid}`, "entity", subject.qid!), fetcher), subject.title, "subject");
      if (subject.qid && photos.length < enough) await ask(`commons « représente ${subject.title} »`, () => searchCommons(query(`haswbstatement:P180=${subject.qid}`, "entity", subject.qid!), fetcher, { newest: true, limit: 24 }), subject.title, "subject");
      if (photos.length < enough) await ask(`commons « ${subject.title} »`, () => searchCommons(query(`"${subject.title.replace(/\s*\([^)]*\)$/, "").replace(/"/g, "")}"`, "entity"), fetcher, { limit: 24 }), subject.title, "subject");
    }
    if (!photos.length && subjects[0]) await ask(`openverse « ${subjects[0].title} »`, () => searchOpenverse(query(subjects[0].title, "entity"), fetcher), subjects[0].title, "subject");
    // Photo de contexte seulement si aucun sujet nommé n'a donné de photo.
    const named = photos.length;
    for (const scene of plan.scenes.slice(0, 5)) {
      if (named || photos.length >= enough) break;
      await ask(`commons « ${scene} »`, () => searchCommons(query(scene, "entity"), fetcher, { limit: 24 }), scene, "context");
    }
    if (!photos.length && plan.scenes[0]) await ask(`openverse « ${plan.scenes[0]} »`, () => searchOpenverse(query(plan.scenes[0], "entity"), fetcher), plan.scenes[0], "context");
  } catch (error) { technical = true; trace.push(`arrêt : ${String((error as Error)?.message ?? error).slice(0, 50)}`); }
  const rank = { event: 0, archive: 1, context: 2 };
  photos.sort((a, b) => rank[a.level] - rank[b.level] || b.score.total - a.score.total || a.candidate.providerPosition - b.candidate.providerPosition);
  return { photos, trace, technical };
}
