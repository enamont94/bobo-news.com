import test from "node:test";
import assert from "node:assert/strict";
import { analyzeArticle, buildQueries, cleanMention, commonsCandidates, openverseCandidates, findScoredPhotos, entityKind, matchTeams, PHOTO_MIN_SCORE, photoYearOf, scorePhoto, type PhotoCandidate, type ResolvedEntity } from "../src/media/photo-engine";

const ARG: ResolvedEntity = { mention: "Argentine", qid: "Q79800", title: "Équipe d'Argentine de football", description: "sélection nationale de football", labels: { fr: "équipe d'Argentine de football", en: "Argentina national football team", es: "Selección de fútbol de Argentina" }, kind: "team" };
const BRA: ResolvedEntity = { mention: "Brésil", qid: "Q83459", title: "Équipe du Brésil de football", description: "sélection nationale de football", labels: { fr: "équipe du Brésil de football", en: "Brazil national football team", es: "Selección de fútbol de Brasil" }, kind: "team" };
const article = { title: "Argentine 2-1 Brésil : l'Albiceleste s'impose en Copa América", excerpt: "Victoire de la sélection argentine face au Brésil.", category: "sport", publishedAt: "2026-07-10T22:00:00Z" };

function photo(overrides: Partial<PhotoCandidate>): PhotoCandidate {
  return {
    title: "Argentina national football team", imageUrl: "https://upload.wikimedia.org/x/2000px-a.jpg", thumbnailUrl: "https://upload.wikimedia.org/x/a.jpg",
    sourcePageUrl: "https://commons.wikimedia.org/wiki/File:A.jpg", sourceDomain: "commons.wikimedia.org", sourceName: "Wikimedia Commons",
    width: 3000, height: 2000, provider: "wikimedia-commons", providerPosition: 1, creator: "Jane Doe", license: "cc-by-sa-4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/", credit: "Jane Doe / Wikimedia Commons (CC BY-SA 4.0)", categories: [], description: "", takenAt: null, depicts: [],
    ...overrides,
  };
}

test("analyse : équipes, compétition, date et nature du sujet", () => {
  const analysis = analyzeArticle(article);
  assert.deepEqual(matchTeams(article.title), ["Argentine", "Brésil"]);
  assert.equal(analysis.mainEntity, "Argentine");
  assert.deepEqual(analysis.opponents, ["Brésil"]);
  assert.equal(analysis.competition, "Copa América");
  assert.equal(analysis.subjectKind, "match");
  assert.equal(analysis.year, 2026);
  assert.equal(analysis.sport, "football");
});

test("mentions nettoyées : fragment de phrase, préfixe, répétition", () => {
  assert.equal(cleanMention("Mort de Frank Miller"), "Frank Miller");
  assert.equal(cleanMention("Procès Bolloré"), "Bolloré");
  assert.equal(cleanMention("France. Cette"), "France");
  assert.equal(cleanMention("Marine Le Pen Marine Le"), "Marine Le Pen");
  const maserati = analyzeArticle({ title: "Maserati s'allie à JAC et Huawei pour électrifier son futur Levante", content: "Le constructeur Maserati a signé un accord avec JAC." });
  assert.equal(maserati.mainEntity, "Maserati");
});

test("requêtes : événement exact d'abord, multilingues, jamais la rubrique seule", () => {
  const analysis = analyzeArticle(article);
  const queries = buildQueries(analysis, [ARG, BRA]);
  assert.equal(queries[0].tier, "exact-event");
  assert.ok(queries[0].query.includes("haswbstatement:P180=Q79800") && queries[0].query.includes("Q83459"));
  assert.ok(queries.some((q) => q.lang === "en" && q.query.includes("Argentina national football team") && q.query.includes("Brazil")));
  assert.ok(queries.some((q) => q.lang === "es" && q.query.includes("Selección de fútbol de Argentina")));
  assert.ok(queries.some((q) => q.tier === "entity-recent" && q.query.includes("2026")));
  for (const q of queries) assert.ok(!/^\s*(sport|football)\s*$/i.test(q.query), "requête de rubrique seule");
  assert.deepEqual(buildQueries(analyzeArticle({ title: "les impôts augmentent" }), []), []);
});

test("note : photo du match ≥ 75, ancienne célébration étiquetée archive", () => {
  const analysis = analyzeArticle(article);
  const match = scorePhoto(photo({ title: "Argentina vs Brazil Copa America 2026", takenAt: "2026-07-10", depicts: ["Q79800"], categories: ["Argentina national football team at the 2026 Copa América"] }), analysis, [ARG, BRA]);
  assert.ok(match.eligible, JSON.stringify(match));
  assert.equal(match.breakdown.entity, 30);
  assert.equal(match.breakdown.event, 25);
  assert.equal(match.breakdown.freshness, 20);
  assert.equal(match.archive, false);
  assert.equal(match.label, null);
  const old = scorePhoto(photo({ title: "Argentina players celebrating 2014", takenAt: "2014-07-05", description: "celebration" }), analysis, [ARG, BRA]);
  assert.equal(old.eligible, false);
  assert.ok(old.total < PHOTO_MIN_SCORE);
  const recentTeam = scorePhoto(photo({ title: "Argentina national football team Copa America 2026 training", takenAt: "2026-06-20" }), analysis, [ARG, BRA]);
  assert.ok(recentTeam.eligible, JSON.stringify(recentTeam));
  assert.equal(recentTeam.archive, true);
  assert.match(recentTeam.label ?? "", /Photo d'archive \(2026\)/);
});

test("droits : prérequis absolu, jamais de licence supposée", () => {
  const analysis = analyzeArticle(article);
  const base = { title: "Argentina vs Brazil 2026", takenAt: "2026-07-10", depicts: ["Q79800"] };
  for (const bad of [{ license: "cc-by-nc-4.0", licenseUrl: "https://creativecommons.org/licenses/by-nc/4.0/" }, { license: "", licenseUrl: "" }, { creator: "" }, { provider: "google-cse" as const }]) {
    const score = scorePhoto(photo({ ...base, ...bad }), analysis, [ARG, BRA]);
    assert.equal(score.eligible, false);
    assert.equal(score.rejected, "DROITS_NON_VERIFIES");
  }
  const parsed = commonsCandidates({ query: { pages: { "1": { title: "File:Messi 2026.jpg", index: 1, imageinfo: [{ thumburl: "https://upload.wikimedia.org/a/2000px-m.jpg", url: "https://upload.wikimedia.org/a/m.jpg", width: 4000, height: 2600, mime: "image/jpeg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Messi_2026.jpg", extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0" }, DateTimeOriginal: { value: "2026:03:14 20:11:02" }, Categories: { value: "Lionel Messi in 2026|Inter Miami CF" } } }] } } } }, { query: "Messi", lang: "en", tier: "entity" });
  assert.equal(parsed[0].creator, undefined, "pas d'auteur inventé");
  assert.equal(parsed[0].credit, "Wikimedia Commons (CC BY-SA 4.0)");
  assert.equal(parsed[0].takenAt, "2026-03-14 20:11:02");
  assert.deepEqual(parsed[0].categories, ["Lionel Messi in 2026", "Inter Miami CF"]);
  // Licence par attribution sans auteur : refusée (le crédit ne peut pas être authentique).
  assert.equal(scorePhoto(parsed[0], analyzeArticle({ title: "Lionel Messi prolonge à Inter Miami", publishedAt: "2026-03-20" }), [{ mention: "Lionel Messi", qid: "Q615", title: "Lionel Messi", description: "footballeur argentin", labels: { en: "Lionel Messi" }, kind: "person" }]).rejected, "DROITS_NON_VERIFIES");
});

test("rejets : sans l'entité, illustration, IA générée, statue", () => {
  const analysis = analyzeArticle(article);
  assert.equal(scorePhoto(photo({ title: "Football stadium at night" }), analysis, [ARG, BRA]).rejected, "ENTITE_PRINCIPALE_ABSENTE");
  assert.equal(scorePhoto(photo({ title: "Argentina national football team illustration" }), analysis, [ARG, BRA]).eligible, false);
  assert.equal(scorePhoto(photo({ title: "Argentina national football team", description: "AI-generated image" }), analysis, [ARG, BRA]).rejected, "ILLUSTRATION_OU_IMAGE_NON_DOCUMENTAIRE");
  assert.equal(scorePhoto(photo({ title: "Argentina national football team logo" }), analysis, [ARG, BRA]).eligible, false);
});

test("personnalité : portrait récent accepté, ancien refusé ; hommage : archive datée acceptée", () => {
  const miller: ResolvedEntity = { mention: "Frank Miller", qid: "Q295720", title: "Frank Miller (auteur)", description: "auteur de bande dessinée américain", labels: { fr: "Frank Miller", en: "Frank Miller" }, kind: "person" };
  const news = analyzeArticle({ title: "Frank Miller dévoile un nouveau Batman", publishedAt: "2026-12-01" });
  assert.ok(scorePhoto(photo({ title: "Frank Miller at Comic-Con 2026", takenAt: "2026-07-25", width: 3000, height: 2000 }), news, [miller]).eligible);
  assert.equal(scorePhoto(photo({ title: "Frank Miller 2011", takenAt: "2011-07-21" }), news, [miller]).eligible, false);
  const obituary = analyzeArticle({ title: "Mort de Frank Miller, dessinateur de « Sin City »", publishedAt: "2026-12-10" });
  assert.equal(obituary.retrospective, true);
  const archive = scorePhoto(photo({ title: "Frank Miller 2011", takenAt: "2011-07-21" }), obituary, [miller]);
  assert.ok(archive.eligible, JSON.stringify(archive));
  assert.equal(archive.label, "Photo d'archive (2011)");
});

test("nature Wikidata et année de prise de vue", () => {
  assert.equal(entityKind(["Q5"]), "person");
  assert.equal(entityKind(["Q6979593"]), "team");
  assert.equal(entityKind(["Q4830453"]), "organization");
  assert.equal(entityKind([], "commune française"), "place");
  assert.equal(photoYearOf({ takenAt: null, title: "Paris 2019 marathon", categories: ["2024 in Paris"] }), 2024);
  assert.equal(photoYearOf({ takenAt: "2021:05:01 10:00:00", title: "x" }), 2021);
});

test("relais Openverse : licence et auteur repris tels quels, NC exclu, archive datée", async () => {
  const lisnard = { title: "David Lisnard en 2026", foreign_landing_url: "https://commons.wikimedia.org/w/index.php?curid=201543213", url: "https://upload.wikimedia.org/wikipedia/commons/c/ce/David_Lisnard_en_2026.jpg", creator: "Grégor Sauvagère", license: "by-sa", license_version: "4.0", license_url: "https://creativecommons.org/licenses/by-sa/4.0/", source: "wikimedia", width: 2160, height: 1620, filetype: "jpg" };
  const nc = { ...lisnard, url: "https://live.staticflickr.com/1/nc.jpg", foreign_landing_url: "https://www.flickr.com/photos/x/1", license: "by-nc", license_url: "https://creativecommons.org/licenses/by-nc/2.0/", source: "flickr" };
  const query = { query: "David Lisnard 2026", lang: "mul" as const, tier: "entity-recent" as const };
  const [cand, ncCand] = openverseCandidates({ results: [lisnard, nc] }, query);
  assert.equal(cand.provider, "openverse");
  assert.equal(cand.license, "cc-by-sa-4.0");
  assert.equal(cand.credit, "Grégor Sauvagère / Wikimedia Commons (CC BY-SA 4.0)");
  const article = { id: "1", title: "David Lisnard veut réécrire le Code du travail avec un contrat unique", excerpt: "Le maire de Cannes propose un contrat unique.", content: "David Lisnard, président de Nouvelle Énergie, a présenté mardi sa proposition.", tags: [], category: "politique", publishedAt: "2026-12-10T08:00:00Z" };
  const analysis = analyzeArticle(article);
  const entities: ResolvedEntity[] = [{ mention: "David Lisnard", qid: "Q3017880", title: "David Lisnard", description: "homme politique français", labels: { fr: "David Lisnard", en: "David Lisnard" }, kind: "person" }];
  assert.equal(scorePhoto(ncCand, analysis, entities).rejected, "DROITS_NON_VERIFIES");
  const s = scorePhoto(cand, analysis, entities);
  assert.equal(s.breakdown.entity, 30);
  assert.equal(s.photoYear, 2026);
  assert.equal(s.label, "Photo d'archive (2026)", "jamais présentée comme photo de l'événement");
  // Commons sans résultat conforme : relais Openverse.
  const calls: string[] = [];
  const fetcher = async (url: string) => {
    calls.push(new URL(url).hostname);
    if (url.includes("fr.wikipedia.org")) return { query: { pages: { "1": { title: "David Lisnard", index: 1, description: "homme politique français", pageprops: { wikibase_item: "Q3017880" } } } } };
    if (url.includes("wikidata.org")) return { entities: { Q3017880: { labels: { fr: { value: "David Lisnard" } }, claims: { P31: [{ mainsnak: { datavalue: { value: { id: "Q5" } } } }] } } } };
    if (url.includes("commons.wikimedia.org")) return { query: { pages: {} } };
    return { results: [lisnard, nc] };
  };
  const result = await findScoredPhotos(article, fetcher);
  assert.ok(calls.includes("api.openverse.org"), "Commons vide : relais Openverse");
  assert.equal(result.ranked[0]?.candidate.provider, "openverse");
  assert.ok(result.ranked.every((r) => r.score.total >= PHOTO_MIN_SCORE));
});

test("analyse sur titres réels : sujet après les deux-points, citation, contexte, aucun « match » hors sport", () => {
  const a = (title: string, extra: Partial<{ excerpt: string; content: string; tags: string; category: string }> = {}) => analyzeArticle({ title, excerpt: extra.excerpt ?? "", content: extra.content ?? "", tags: extra.tags ?? "", category: extra.category ?? "france", publishedAt: "2026-12-10T08:00:00Z" });
  assert.match(a("Sénégal : Diomaye Faye réconforte les familles endeuillées par le naufrage de Bargny", { content: "Le président Bassirou Diomaye Faye s'est rendu à Bargny." }).mainEntity ?? "", /Diomaye Faye$/);
  assert.equal(a("Frank Miller, auteur de « Batman : The Dark Knight », est mort à 69 ans", { content: "Frank Miller a marqué Batman. Il a aussi travaillé pour Marvel\n\nFrank Miller laisse une œuvre immense.", tags: "frank miller,batman" }).mainEntity, "Frank Miller");
  const haiti = a("Haïti : la commune de Carrefour ravagée par des affrontements meurtriers", { content: "À Carrefour, en Haïti, les gangs ont attaqué. Carrefour est une commune voisine de Port-au-Prince. Carrefour reste isolée." });
  // Sujet « Carrefour » : toujours accompagné du contexte « Haïti » (la commune, pas l'enseigne).
  assert.ok(haiti.mainEntity === "Haïti" || (haiti.mainEntity === "Carrefour" && haiti.context === "Haïti"));
  assert.equal(a("Présidentielle 2027 : les limites des chatbots pour connaître les programmes").mainEntity, null, "aucune entité photographiable : IMAGE_PENDING plutôt qu'une image vague");
  const lepen = a("L'inquiétude de Zelensky face à une possible victoire de Marine Le Pen", { category: "politique", content: "Volodymyr Zelensky s'inquiète d'une victoire de Marine Le Pen." });
  assert.ok(!lepen.eventWords.includes("match") && !lepen.eventWords.includes("celebration"), "« face à » et « victoire » ne sont pas sportifs ici");
  assert.equal(a("Dune : le succès planétaire d'une saga", { category: "culture", excerpt: "Un phénomène mondial." }).competition, null, "« mondial » hors sport n'est pas la Coupe du monde");
  assert.equal(a("Les Bleues du handball se qualifient pour le tour principal de l'Euro 2026", { category: "sport" }).competition, "Championnat d'Europe");
});

test("résolution d'entité : une page sans mot commun avec la mention est refusée (CNews ≠ ONU)", async () => {
  const { resolveEntities } = await import("../src/media/photo-engine");
  const art = { title: "Des manifestations pour \"débrancher CNews\" dans plusieurs villes françaises", excerpt: "Le collectif Débranchez CNews a manifesté.", content: "Une rapporteuse de l'Organisation des Nations unies a été citée.", category: "France", publishedAt: "2026-12-12T20:00:00Z" };
  const analysis = { ...analyzeArticle(art), mainEntity: "Débranchez CNews", opponents: [], entities: ["Débranchez CNews"] };
  const fetcher = async (url: string) => url.includes("wikipedia")
    ? { query: { pages: { "1": { title: "Organisation des Nations unies", index: 1, description: "organisation internationale", pageprops: { wikibase_item: "Q1065" } } } } }
    : { entities: {} };
  assert.deepEqual(await resolveEntities(analysis, art, fetcher), []);
});

// Cas réels publiés avec une image hors sujet avant la correction.
async function resolveWith(title: string, mention: string, page: { title: string; description: string }, content = "") {
  const { resolveEntities } = await import("../src/media/photo-engine");
  const art = { title, excerpt: "", content, category: "france", publishedAt: "2026-12-12T20:00:00Z" };
  const analysis = { ...analyzeArticle(art), mainEntity: mention, opponents: [], entities: [mention] };
  return resolveEntities(analysis, art, async (url: string) => url.includes("wikipedia") ? { query: { pages: { "1": { ...page, index: 1, pageprops: { wikibase_item: "Q1" } } } } } : { entities: {} });
}

test("cause racine : un mot isolé ne se résout pas en homonyme", async () => {
  assert.deepEqual(await resolveWith("Trois associations LGBT+ portent plainte", "Trois", { title: "Trois-Rivières", description: "ville du Québec" }), []);
  assert.deepEqual(await resolveWith("SpaceX fait décoller Starship", "Starship", { title: "Starship Troopers", description: "film de Paul Verhoeven" }), []);
  assert.deepEqual(await resolveWith("Des maires refusent de signer", "Des maires", { title: "Organisation des Nations unies", description: "organisation internationale" }, "L'Organisation des Nations unies est citée."), []);
  assert.equal((await resolveWith("Mélenchon répond à ses détracteurs", "Mélenchon", { title: "Jean-Luc Mélenchon", description: "homme politique français, né en 1951" })).length, 1, "nom de famille seul : toujours reconnu");
});

test("cause racine : la photo d'une ville n'illustre pas ce qui s'y passe", () => {
  const art = { title: "Pantin : un incendie détruit un entrepôt", excerpt: "Un incendie s'est déclaré à Pantin.", content: "", category: "france", publishedAt: "2026-12-12T20:00:00Z" };
  const analysis = { ...analyzeArticle(art), mainEntity: "Pantin", eventDate: "2026-12-12", eventWords: ["incendie"] };
  const pantin: ResolvedEntity = { mention: "Pantin", qid: "Q193877", title: "Pantin", description: "commune française", labels: { fr: "Pantin" }, kind: "place" };
  const file = { title: "Mairie de Pantin", description: "Vue de Pantin", depicts: ["Q193877"], takenAt: "2024-05-01" };
  assert.equal(scorePhoto(photo(file), analysis, [pantin]).rejected, "LIEU_SANS_RAPPORT_DIRECT");
  assert.equal(scorePhoto(photo({ ...file, takenAt: "2026-12-12" }), analysis, [pantin]).rejected, "LIEU_SANS_RAPPORT_DIRECT", "le même jour ne suffit pas");
  assert.notEqual(scorePhoto(photo({ ...file, title: "Incendie à Pantin", description: "Incendie d'un entrepôt", takenAt: "2026-12-12" }), analysis, [pantin]).rejected, "LIEU_SANS_RAPPORT_DIRECT");
});
