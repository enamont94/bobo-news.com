import test from "node:test";
import assert from "node:assert/strict";
import { fetchCatalogue } from "../src/media/photo-engine";
import { judgePhoto, parseBlind, parseEditorial, scorePair } from "../src/media/visual-judge";
import { serviceScenes, sharesService } from "../src/media/french-services";
import { planFromBrief, resolveSubjects, searchPhotos } from "../src/media/visual-search";
import { parsePhotoReview, reviewPhoto } from "../src/media/photo-review";
import { featureOverBudget } from "../src/cache/d1-budget";
import { cropGravities, findPlannedPhoto, isDownloadOutage } from "../src/media/photo-retrofit";
import { mistralNeurons, recordNeurons, settleNeurons } from "../src/content/workers-ai";
import { auditBatch, nextRepairs, repairArticle, rollbackArticle } from "../src/media/illustration/audit";
import { resetIllustrationSchemaForTests } from "../src/media/illustration/store";
import { BRIEF, addArticle, fakeMedia, geminiFetch, memoryD1 } from "./helpers-illustration";

const page = (index: number, title: string, meta: Record<string, string> = {}, size: [number, number] = [3000, 2000]) => ({ title: `File:${title}.jpg`, index, imageinfo: [{
  url: `https://upload.wikimedia.org/${encodeURIComponent(title)}.jpg`, width: size[0], height: size[1], mime: "image/jpeg", descriptionurl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title)}.jpg`,
  extmetadata: Object.fromEntries(Object.entries({ Artist: "Jane Doe", LicenseShortName: "CC BY-SA 4.0", LicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", ...meta }).map(([key, value]) => [key, { value }])) }] });
const pages = (...list: ReturnType<typeof page>[]) => ({ query: { pages: Object.fromEntries(list.map((item, i) => [i, item])) } });
/** Faux catalogue : la requête reçue décide de la réponse. */
const catalogue = (answers: Array<[RegExp, unknown]>) => { const asked: string[] = []; return { asked, fetcher: async (url: string) => {
  const text = decodeURIComponent(url.replace(/\+/g, " ")); asked.push(text);
  const hit = answers.find(([pattern]) => pattern.test(text)); if (hit?.[1] instanceof Error) throw hit[1]; return hit?.[1] ?? {}; } }; };
const wiki = (title: string, qid: string) => ({ query: { pages: { 1: { title, pageprops: { wikibase_item: qid } } } } });
const article = { publishedAt: "2026-12-25 10:00:00" };

test("Commons occupé (HTTP 200 avec une erreur) : nouvel essai, jamais « 0 photo »", async () => {
  const original = globalThis.fetch; let calls = 0; const waits: number[] = [];
  const busy = { error: { code: "cirrussearch-too-busy-error" } };
  try {
    globalThis.fetch = (async () => new Response(JSON.stringify(++calls < 3 ? busy : { query: {} }))) as typeof fetch;
    assert.deepEqual(await fetchCatalogue("https://commons.wikimedia.org/w/api.php", () => {}, { sleep: async (ms) => { waits.push(ms); } }), { query: {} });
    assert.deepEqual([calls, waits], [3, [1000, 2000]]);
    globalThis.fetch = (async () => new Response(JSON.stringify(busy))) as typeof fetch;
    await assert.rejects(fetchCatalogue("https://commons.wikimedia.org/w/api.php", () => {}, { sleep: async () => {} }), /HTTP_503.*busy/);
    calls = 0; globalThis.fetch = (async () => { calls++; return new Response("", { status: 429, headers: { "retry-after": "35" } }); }) as typeof fetch;
    await assert.rejects(fetchCatalogue("https://commons.wikimedia.org/w/api.php", () => {}, { sleep: async () => {} }), /HTTP_429/);
    assert.equal(calls, 1, "le délai demandé par le catalogue est respecté : on reviendra plus tard");
  } finally { globalThis.fetch = original; }
});

test("sujets : redirection suivie, homonymie et page absente ignorées", async () => {
  const { fetcher } = catalogue([[/titles=/, { query: { redirects: [{ from: "MLP", to: "Marine Le Pen" }], pages: { 1: { title: "Marine Le Pen", pageprops: { wikibase_item: "Q12927" } }, 2: { title: "Mercure", pageprops: { wikibase_item: "Q1", disambiguation: "" } }, 3: { title: "Zzz", missing: "" } } } }]]);
  assert.deepEqual((await resolveSubjects(["MLP", "Mercure", "Zzz"], fetcher)).map((item) => item.qid), ["Q12927", null, null]);
});

test("ordre : photo du moment, puis archive, avec leur mention ; droits et cartes refusés", async () => {
  const { fetcher, asked } = catalogue([[/titles=/, wiki("Marine Le Pen", "Q12927")], [/P180=Q12927/, pages(
    page(1, "Marine Le Pen portrait", { DateTimeOriginal: "2022-04-10" }), page(2, "Marine Le Pen meeting", { DateTimeOriginal: "2026-12-24" }),
    page(3, "Marine Le Pen agence", { LicenseShortName: "CC BY-NC 4.0", LicenseUrl: "https://creativecommons.org/licenses/by-nc/4.0" }), page(4, "Carte vote Marine Le Pen map"), page(5, "Marine Le Pen 1995", { DateTimeOriginal: "1995-01-01" }))]]);
  const { photos, technical } = await searchPhotos(article, { subjects: ["Marine Le Pen"], scenes: ["polling station France"] }, fetcher, { enough: 2 });
  assert.deepEqual(photos.map((item) => [item.level, item.score.label]), [["event", "Photo prise le 24/12/2026"], ["archive", "Photo d'archive (2022)"]]);
  assert.equal(technical, false); assert.equal(asked.length, 3, "page Wikipédia, catégorie, puis photos du sujet");
});

test("contexte seulement sans photo du sujet, toujours signalé ; une panne n'est pas une absence", async () => {
  const context = catalogue([[/polling station/, pages(page(1, "Polling station in Lyon", { DateTimeOriginal: "2024-07-07" }))]]);
  const found = await searchPhotos(article, { subjects: [], scenes: ["polling station France"] }, context.fetcher);
  assert.deepEqual(found.photos.map((item) => [item.level, item.score.label]), [["context", "Photo d'illustration"]]);
  const down = catalogue([[/titles=/, wiki("X", "Q9")], [/./, new Error("HTTP_503:commons.wikimedia.org")]]);
  const none = await searchPhotos(article, { subjects: ["X"], scenes: ["a b"] }, down.fetcher);
  assert.deepEqual([none.photos.length, none.technical], [0, true]);
});

test("recherche par nom : une photo qui ne cite pas le sujet est écartée", async () => {
  const { fetcher } = catalogue([[/titles=/, wiki("Aurélie Trouvé", "Q2872015")], [/"Aurélie Trouvé"/, pages(page(1, "Assemblée nationale, Paris"), page(2, "Aurélie Trouvé en 2022", { DateTimeOriginal: "2022-05-01" }))]]);
  assert.deepEqual((await searchPhotos(article, { subjects: ["Aurélie Trouvé"], scenes: [] }, fetcher)).photos.map((item) => item.candidate.title), ["Aurélie Trouvé en 2022"]);
});

test("contrôle visuel : reçoit la fiche du catalogue et l'interdiction de reconnaître un visage", async () => {
  let sent = "";
  const db = { prepare: () => ({ bind() { return this; }, run: async () => ({ meta: {} }), first: async () => null, all: async () => ({ results: [] }) }), exec: async () => ({}), batch: async () => [] };
  const env = { DB: db as never, AI: { run: async (_: string, body: unknown) => { sent = JSON.stringify(body); return { response: JSON.stringify({ relevant: true, photo: true, mediaLogo: false, overlayText: false, synthetic: false, confidence: 1 }) }; } } as never };
  const verdict = await reviewPhoto(env, { bytes: new ArrayBuffer(8), mimeType: "image/jpeg" }, { title: "T" }, { title: "Marine Le Pen 2022", date: "2022", use: "archive" });
  assert.equal(verdict.accepted, true); assert.match(sent, /Marine Le Pen 2022/); assert.match(sent, /never recognise anyone from their face/);
});

const BLIND_OK = { subject: "a building", action: "none", setting: "street", objects: "columns", sport: "none", readable_text: "none", photograph: true, synthetic: false, added_mark: false, technique: "good", composition: "good" };
const JUDGE_OK = { type: "scene", story_about: "x", photo_shows: "x", story_kind: "place", match: "exact", connection: "strong", contradiction: false, wrong_person: false, wrong_sport: false, wrong_place: false, wrong_version: false, mistaken_for_event: false, implicates_innocent: false, reason: "Sujet exact." };

test("photo trouvée : contrôlée sans notre logo, recherche plafonnée, contrôleur en panne = aucune publication", async () => {
  const { sqlite, db } = memoryD1(); addArticle(sqlite, 1); const media = fakeMedia(); const original = globalThis.fetch;
  const jpeg = new Uint8Array(4000); jpeg.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x07, 0xd0, 0x0b, 0xb8, 0x03]);
  let api = 0; let answer: unknown = JUDGE_OK;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = decodeURIComponent(String(input).replace(/\+/g, " "));
    if (url.startsWith("https://upload.wikimedia.org/")) return new Response(jpeg, { headers: { "content-type": "image/jpeg", "content-length": "4000" } });
    api++;
    if (/titles=/.test(url)) return Response.json(wiki("Palais Bourbon", "Q190063"));
    return Response.json(/P180=Q190063/.test(url) ? pages(page(1, "Palais Bourbon", { DateTimeOriginal: "2023-05-01" })) : {});
  }) as typeof fetch;
  const env = { DB: db, IMAGES: media.images, MEDIA_BUCKET: media.bucket, MEDIA_PUBLIC_URL: "https://media.example", AI: { run: async (_: string, body: { messages: Array<{ content: unknown }> }) => { if (answer instanceof Error) throw answer; return { response: JSON.stringify(Array.isArray(body.messages[1].content) ? BLIND_OK : answer) }; } } } as never;
  try {
    const trace: string[] = [];
    const input = { id: 1, title: "Budget", published_at: "2026-12-25 10:00:00", category: "politique" };
    const { found } = await findPlannedPhoto(env, input, { subjects: ["Palais Bourbon"], scenes: [] }, trace);
    assert.ok(found, trace.join(" | "));
    assert.equal(found.candidate.v5!.score.label, "Photo d'archive (2023)");
    const reviewed = media.renders.find((item) => item.output.format === "image/jpeg")!;
    assert.equal(reviewed.draws.length, 0, "aucun logo dans l'image contrôlée");
    assert.ok(media.renders.some((item) => item.draws.length === 2), "la version publiée est signée");
    assert.ok(api <= 16);
    answer = new Error("down");
    const down = await findPlannedPhoto(env, input, { subjects: ["Palais Bourbon"], scenes: [] }, []);
    assert.deepEqual([down.found, down.technical], [null, true]);
  } finally { globalThis.fetch = original; }
});

test("même jour mais sujet non nommé : archive, jamais « photo de l'événement »", async () => {
  const { fetcher } = catalogue([[/titles=/, wiki("Jour de l'an", "Q196627")], [/P180=Q196627/, pages(page(1, "Moscow bridge decorations", { DateTimeOriginal: "2026-12-24" }))]]);
  assert.deepEqual((await searchPhotos(article, { subjects: ["Jour de l'an"], scenes: [] }, fetcher)).photos.map((item) => item.level), ["archive"]);
});

test("personnalité du titre cherchée en premier ; une personne sans page Wikipédia ne l'est jamais", async () => {
  const plan = planFromBrief("François Hollande publie une vidéo de vœux futuristes", { people: ["Emmanuel Macron", "François Hollande"], photoSubjects: ["Retour vers le futur"], photoScenes: ["film set"] });
  assert.deepEqual(plan, { people: ["François Hollande"], subjects: ["Retour vers le futur"], scenes: ["film set"] });
  const { fetcher, asked } = catalogue([]);
  await searchPhotos(article, { people: ["Jean Inconnu"], subjects: [], scenes: [] }, fetcher);
  assert.equal(asked.length, 1, "seule la page Wikipédia est vérifiée, aucune photo cherchée");
});

test("un portrait seul passe devant une photo à deux", async () => {
  const { fetcher } = catalogue([[/titles=/, wiki("François Hollande", "Q157")], [/P180=Q157/, pages(page(1, "François Hollande & Enrico Letta", { DateTimeOriginal: "2024-01-01" }), page(2, "François Hollande", { DateTimeOriginal: "2024-01-01" }))]]);
  assert.equal((await searchPhotos(article, { people: ["François Hollande"], subjects: [], scenes: [] }, fetcher)).photos[0].candidate.title, "François Hollande");
});

test("photo de catalogue : sujet identique exigé, et refus si le lecteur peut être trompé", () => {
  const base = { photo: true, mediaLogo: false, overlayText: false, synthetic: false, confidence: 1 };
  const verdict = (value: object) => parsePhotoReview({ response: JSON.stringify({ ...base, ...value }) }).reason;
  assert.equal(verdict({ same_subject: true, misleading: false }), "PHOTO_VISUALLY_REVIEWED");
  assert.equal(verdict({ same_subject: true, misleading: true }), "PHOTO_UNRELATED_SUBJECT");
  assert.equal(verdict({ same_subject: false, misleading: false }), "PHOTO_UNRELATED_SUBJECT");
  assert.equal(verdict({ same_subject: true }), "PHOTO_REVIEW_INVALID", "réponse incomplète : jamais une autorisation");
});

const judged = (editorial: object, blind: object = {}, facts = {}) => scorePair(parseBlind({ response: JSON.stringify({ ...BLIND_OK, ...blind }) }), parseEditorial({ response: JSON.stringify({ ...JUDGE_OK, ...editorial }) }), { ageYears: 1, sameEvent: false, reused: 0, documented: true, ...facts });

test("note sur 100 : un défaut bloquant l'emporte, une photo seulement « liée » ne passe jamais", () => {
  assert.deepEqual([judged({}).accepted, judged({}).total], [true, 99]);
  for (const key of ["contradiction", "wrong_person", "wrong_sport", "wrong_version", "mistaken_for_event", "implicates_innocent", "wrong_place"]) assert.equal(judged({ [key]: true }).accepted, false, key);
  for (const blind of [{ photograph: false }, { synthetic: true }, { added_mark: true }]) assert.equal(judged({}, blind).accepted, false);
  assert.equal(judged({ match: "related" }).accepted, false);
  assert.equal(judged({ wrong_place: true, story_kind: "person" }).accepted, true, "un portrait de la bonne personne pris ailleurs reste une archive valable");
});

// Réponses réelles du contrôleur, enregistrées le 27/12/2026, sur trois erreurs publiées par l'ancien moteur.
test("non-régression : Tokyo Pride, football pour la boxe, conférence IA pour les maires", () => {
  assert.match(judged({ match: "related", connection: "weak", contradiction: true, wrong_place: true, story_kind: "topic" }).reason, /MAUVAIS_LIEU/, "Tokyo Pride / sapins de Noël à Tokyo");
  assert.match(judged({ match: "none", connection: "weak", wrong_sport: true, story_kind: "person" }).reason, /MAUVAIS_SPORT/, "joueur de football / combat KSI - Jake Paul");
  assert.match(judged({ match: "none", connection: "weak", wrong_place: true, story_kind: "topic" }).reason, /MAUVAIS_LIEU/, "intervenant IA / maires et prime");
});

test("réponse incomplète d'un évaluateur : aucune autorisation ; la description reste aveugle", async () => {
  const sent: string[] = []; const { db } = memoryD1();
  const env = { DB: db, AI: { run: async (_: string, body: unknown) => { sent.push(JSON.stringify(body)); return { response: JSON.stringify(sent.length === 1 ? BLIND_OK : { ...JUDGE_OK, wrong_person: undefined }) }; } } } as never;
  const verdict = await judgePhoto(env, { bytes: new ArrayBuffer(8), mimeType: "image/jpeg" }, { title: "TITRE SECRET" }, { title: "FICHE SECRETE", use: "archive" }, { ageYears: 1, sameEvent: false, reused: 0, documented: true });
  assert.deepEqual([verdict.accepted, verdict.unavailable], [false, true]);
  assert.doesNotMatch(sent[0], /SECRET/); assert.match(sent[1], /TITRE SECRET/); assert.doesNotMatch(sent[1], /base64/);
});

test("moteur de recherche de Commons saturé : la catégorie du sujet fournit quand même des photos", async () => {
  const { fetcher } = catalogue([[/titles=/, wiki("Bazar de l'Hôtel de Ville", "Q816124")], [/wbgetclaims/, { claims: { P373: [{ mainsnak: { datavalue: { value: "Bazar de l'Hôtel de Ville" } } }] } }],
    [/gcmtitle=Category:Bazar/, pages(page(1, "Façade rue de Rivoli", { DateTimeOriginal: "2024-06-05" }))], [/gsrsearch/, new Error("HTTP_503:commons.wikimedia.org cirrussearch-too-busy-error")]]);
  const { photos } = await searchPhotos(article, { subjects: ["Bazar de l'Hôtel de Ville"], scenes: [] }, fetcher);
  assert.deepEqual(photos.map((item) => item.candidate.title), ["Façade rue de Rivoli"]);
});

/** Article en ligne avec une photo d'archive ; `reply` : verdict du contrôle éditorial. */
function publishedPhoto(reply: object) {
  resetIllustrationSchemaForTests();
  const { sqlite, db } = memoryD1(); const media = fakeMedia();
  sqlite.exec("INSERT INTO media_assets (id, original_provider, rights_status, storage_key_original) VALUES ('m1','wikimedia-commons','authorized','articles/1/original-aa.jpg')");
  addArticle(sqlite, 1, { status: "published", image_url: "https://media.example/a.webp", featured_image_media_id: "m1", image_kind: "specific", image_query: "Tokyo Pride 2025", image_alt: "Photo d'archive (2025) : stand", image_credit: "Photo d'archive (2025) · X / Wikimedia Commons (CC BY 4.0)" });
  media.files.set("articles/1/original-aa.jpg", { bytes: new Uint8Array(3000).buffer, options: {} });
  const env = { DB: db, IMAGES: media.images, MEDIA_BUCKET: media.bucket, MEDIA_PUBLIC_URL: "https://media.example", GEMINI_API_KEY: "k-test", WORKERS_AI_DAILY_NEURONS: "120000", AI: { run: async (_: string, body: { messages: Array<{ content: unknown }> }) => ({ response: JSON.stringify(Array.isArray(body.messages[1].content) ? BLIND_OK : reply) }) } } as never;
  return { sqlite, db, env, row: () => sqlite.prepare("SELECT a.image_kind AS kind, a.image_url AS url, i.reasons, i.action FROM article_drafts a LEFT JOIN image_audits i ON i.article_id = a.id").get() as Record<string, string> };
}

test("audit du catalogue : photo trompeuse repérée, photo juste conservée", async () => {
  const g = geminiFetch({ brief: [BRIEF] });
  try {
    const bad = publishedPhoto({ ...JUDGE_OK, match: "related", wrong_place: true, story_kind: "topic" }); await auditBatch(bad.env);
    assert.deepEqual([bad.row().reasons, bad.row().action], ["MISLEADING", "repair"]);
    const good = publishedPhoto(JUDGE_OK); await auditBatch(good.env);
    assert.equal(good.row().action, "ok");
  } finally { g.restore(); }
});

test("plafond Google atteint : la photo trompeuse quitte la page, et l'ancienne reste récupérable", async () => {
  const cap = () => new Response(JSON.stringify({ error: { message: "Your project has exceeded its monthly spending cap." } }), { status: 429 });
  const t = publishedPhoto({ ...JUDGE_OK, match: "none", wrong_sport: true });
  const g = geminiFetch({ brief: [BRIEF], image: cap });
  try {
    await auditBatch(t.env);
    assert.equal(await repairArticle(t.env, 1), "generic");
    assert.equal(t.row().kind, "editorial");
    assert.equal(await rollbackArticle(t.db, 1), true);
    assert.equal(t.row().url, "https://media.example/a.webp");
  } finally { g.restore(); }
});

// Constats du contre-audit du 27/12/2026.
test("budget épuisé : l'article reste dans la file mais laisse la place aux autres pendant six heures", async () => {
  const cap = () => new Response(JSON.stringify({ error: { message: "Your project has exceeded its monthly spending cap." } }), { status: 429 });
  const t = publishedPhoto({ ...JUDGE_OK, match: "none", wrong_sport: true }); const g = geminiFetch({ brief: [BRIEF], image: cap });
  try {
    await auditBatch(t.env); await repairArticle(t.env, 1);
    assert.deepEqual([t.row().action, t.row().reasons], ["repair", "GENERIC_VISUAL"]);
    assert.deepEqual(await nextRepairs(t.db), []);
    t.sqlite.exec("UPDATE image_audits SET next_at = datetime('now', '-1 minute')");
    assert.deepEqual(await nextRepairs(t.db), [1]);
  } finally { g.restore(); }
});

test("image changée par la rédaction pendant la réparation, ou rétablie par elle : jamais écrasée", async () => {
  const t = publishedPhoto({ ...JUDGE_OK, match: "none", wrong_sport: true }); const g = geminiFetch({ brief: [BRIEF] });
  try {
    await auditBatch(t.env);
    const inner = globalThis.fetch; globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => { t.sqlite.exec("UPDATE article_drafts SET image_url = 'https://media.example/choix.webp'"); return inner(input, init); }) as typeof fetch;
    assert.equal(await repairArticle(t.env, 1), "skipped");
    assert.equal(t.row().url, "https://media.example/choix.webp");
    globalThis.fetch = inner;
    t.sqlite.exec("UPDATE image_audits SET action = 'rolled_back', image_url = 'https://media.example/autre.webp'");
    assert.deepEqual(await auditBatch(t.env), { audited: 0 });
  } finally { g.restore(); }
});

test("photo seulement « liée » : cherchée mieux, jamais remplacée par un pictogramme ; portrait réutilisé : pas un défaut", async () => {
  const t = publishedPhoto({ ...JUDGE_OK, match: "related" }); const g = geminiFetch({ brief: [BRIEF], image: () => new Response("{}", { status: 503 }) });
  try {
    addArticle(t.sqlite, 2, { status: "published", image_url: "https://media.example/a.webp", featured_image_media_id: "m1", image_kind: "specific", image_query: "Portrait", image_credit: "Photo d'archive (2025) · X / Wikimedia Commons (CC BY 4.0)" });
    await auditBatch(t.env);
    assert.deepEqual(t.sqlite.prepare("SELECT reasons FROM image_audits ORDER BY article_id").all().map((row) => row.reasons), ["LOOSE_SUBJECT", "LOOSE_SUBJECT"]);
    await repairArticle(t.env, 1);
    assert.equal((t.sqlite.prepare("SELECT image_kind AS k FROM article_drafts WHERE id = 1").get() as { k: string }).k, "specific");
  } finally { g.restore(); }
});

test("coupure réseau : à réessayer, jamais comptée comme une photo refusée ; quota photo adapté à l'offre payante", () => {
  for (const message of ["fetch failed", "Network connection lost.", "The operation was aborted due to timeout", "IMAGE_DOWNLOAD_HTTP_503", "IMAGE_DOWNLOAD_HTTP_429"]) assert.equal(isDownloadOutage(message), true, message);
  for (const message of ["70/100 NOTE_70", "PHOTO_DEJA_UTILISEE_3", "IMAGE_DOWNLOAD_HTTP_404", "MAUVAISE_PERSONNE"]) assert.equal(isDownloadOutage(message), false, message);
  assert.equal(featureOverBudget({ features: { photos: 242_349 } } as never, "photos"), false);
  assert.equal(featureOverBudget({ features: { photos: 3_000_001 } } as never, "photos"), true);
});

const SEARCH_STORY = { title: "Une battue pour retrouver une adolescente", excerpt: "Les gendarmes coordonnent les recherches.", content: "La gendarmerie mobilise des bénévoles.", category: "france" };

test("service en intervention : seulement s'il figure dans l'article ET dans la fiche, en France", () => {
  assert.deepEqual(serviceScenes(SEARCH_STORY), ["véhicule gendarmerie nationale"]);
  assert.deepEqual(serviceScenes({ ...SEARCH_STORY, category: "international" }), []);
  assert.equal(sharesService(SEARCH_STORY, { title: "Véhicule_de_la_Gendarmerie" }), true);
  assert.equal(sharesService(SEARCH_STORY, { title: "French fireman", description: "Sapeur-pompier" }), false);
  assert.equal(sharesService({ title: "Manifestation contre le racisme à Lisieux", category: "societe" }, { title: "Sapeur-pompier" }), false);
});

test("vues du lieu toutes refusées : le site cherche ensuite les scènes et le service (battue de Meurthe-et-Moselle)", async () => {
  const { sqlite, db } = memoryD1(); addArticle(sqlite, 1); const media = fakeMedia(); const original = globalThis.fetch;
  const jpeg = new Uint8Array(4000); jpeg.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x07, 0xd0, 0x0b, 0xb8, 0x03]);
  const rules: boolean[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = decodeURIComponent(String(input).replace(/\+/g, " "));
    if (url.startsWith("https://upload.wikimedia.org/")) return new Response(jpeg, { headers: { "content-type": "image/jpeg", "content-length": "4000" } });
    if (/titles=/.test(url)) return Response.json(wiki("Meurthe-et-Moselle", "Q12548"));
    if (/P180=Q12548/.test(url)) return Response.json(pages(page(1, "Chapelle de Meurthe-et-Moselle", { DateTimeOriginal: "2023-05-01" })));
    return Response.json(/véhicule gendarmerie/.test(url) ? pages(page(1, "Véhicule gendarmerie nationale", { DateTimeOriginal: "2024-05-01" })) : {});
  }) as typeof fetch;
  const AI = { run: async (_: string, body: { messages: Array<{ content: unknown }> }) => {
    const user = body.messages[1].content;
    if (Array.isArray(user)) return { response: JSON.stringify(BLIND_OK) };
    const chapel = String(user).includes("Chapelle"); if (String(user).includes("catalogue")) rules.push(String(body.messages[0].content).includes("Extra rule"));
    return { response: JSON.stringify({ ...JUDGE_OK, story_kind: "event", ...(chapel ? { match: "related", connection: "weak" } : {}) }) };
  } };
  try {
    const trace: string[] = [];
    const { found } = await findPlannedPhoto({ DB: db, IMAGES: media.images, MEDIA_BUCKET: media.bucket, MEDIA_PUBLIC_URL: "https://media.example", AI } as never, { id: 1, published_at: "2026-12-27 03:37:55", ...SEARCH_STORY }, { subjects: ["Meurthe-et-Moselle"], scenes: ["search party volunteers field"] }, trace);
    assert.match(found?.candidate.title ?? "", /gendarmerie/, trace.join(" | "));
    assert.match(found!.candidate.v5!.score.label!, /illustration/i);
    assert.deepEqual(rules, [false, true], "la règle du service ne vaut que pour la photo de ce service");
  } finally { globalThis.fetch = original; }
});

test("non-régression : autocollant sur un poteau classé « gare de Shinjuku » → refusé malgré la fiche", async () => {
  const db = { prepare: () => ({ bind() { return this; }, run: async () => ({ meta: {} }), first: async () => null, all: async () => ({ results: [] }) }), batch: async () => [] };
  let asked = 0; let last = "";
  const run = (type: string) => { asked = 0; return judgePhoto({ DB: db as never, WORKERS_AI_DAILY_NEURONS: "120000", AI: { run: async (_: string, body: any) => { asked++; last = JSON.stringify(body.messages); return { response: JSON.stringify(Array.isArray(body.messages[1].content) ? { ...BLIND_OK, subject: "a sticker" } : { ...JUDGE_OK, type }) }; } } as never },
    { bytes: new ArrayBuffer(8), mimeType: "image/jpeg" }, { title: "Des sapins à la gare de Shinjuku" }, { title: "Shinjuku Station", use: "archive" }, { ageYears: 1, sameEvent: false, reused: 0, documented: true }); };
  const detail = await run("detail"); assert.deepEqual([detail.accepted, detail.reason, asked], [false, "SIMPLE_DETAIL", 3]);
  assert.doesNotMatch(last, /Shinjuku/, "cette question ne voit ni la fiche ni l'article");
  assert.equal((await run("scene")).accepted, true);
  const broken = await run("?"); assert.deepEqual([broken.accepted, broken.unavailable], [false, true], "réponse illisible : jamais une autorisation");
});

test("non-régression : rue ou immeuble quand seule la ville correspond (Pantin, Trappes) → refusé", async () => {
  const db = { prepare: () => ({ bind() { return this; }, run: async () => ({ meta: {} }), first: async () => null, all: async () => ({ results: [] }) }), batch: async () => [] };
  const run = (content: string, site: string, scene?: string) => judgePhoto({ DB: db as never, WORKERS_AI_DAILY_NEURONS: "120000", AI: { run: async (_: string, body: any) => ({ response: JSON.stringify(Array.isArray(body.messages[1].content) ? BLIND_OK : { ...JUDGE_OK, type: "town", site }) }) } as never },
    { bytes: new ArrayBuffer(8), mimeType: "image/jpeg" }, { title: "Pantin : un drame dans un immeuble", content }, { title: "Quartier de l'église de Pantin", scene, use: scene ? "context" : "archive" }, { ageYears: 1, sameEvent: false, reused: 0, documented: true });
  const refused = await run("Les faits se sont produits à Pantin.", "Quartier de l'église"); assert.deepEqual([refused.accepted, refused.reason], [false, "SEULE_LA_VILLE_CORRESPOND"]);
  assert.equal((await run("Les faits se sont produits à Pantin.", "")).accepted, false, "lieu sans nom : refus");
  assert.equal((await run("La rénovation du <b>quartier de l’Église</b> commence.", "Quartier de l'église")).accepted, true, "l'article cite ce lieu précis");
  assert.equal((await run("Grève à l'Opéra de Paris.", "Palais Garnier", "Palais Garnier facade Paris")).accepted, true, "lieu nommé par l'analyse de l'article");
  assert.equal((await run("Un drame.", "Pantin", "apartment building Pantin")).accepted, false, "la ville seule ne suffit pas");
  assert.equal((await run("Un drame.", "Rue Hoche", "apartment building Pantin")).accepted, false);
});

test("réponse illisible du contrôleur : la photo suivante est quand même examinée (13 photos de Raphaël Glucksmann abandonnées)", async () => {
  const { sqlite, db } = memoryD1(); addArticle(sqlite, 1); const media = fakeMedia(); const original = globalThis.fetch;
  const jpeg = new Uint8Array(4000); jpeg.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x07, 0xd0, 0x0b, 0xb8, 0x03]);
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = decodeURIComponent(String(input).replace(/\+/g, " "));
    if (url.startsWith("https://upload.wikimedia.org/")) return new Response(jpeg, { headers: { "content-type": "image/jpeg", "content-length": "4000" } });
    if (/titles=/.test(url)) return Response.json(wiki("Raphaël Glucksmann", "Q3419265"));
    return Response.json(/P180=Q3419265/.test(url) ? pages(page(1, "Raphaël Glucksmann un", { DateTimeOriginal: "2025-05-01" }), page(2, "Raphaël Glucksmann deux", { DateTimeOriginal: "2024-05-01" })) : {});
  }) as typeof fetch;
  let views = 0; const run = async (blind: () => string) => { views = 0; const trace: string[] = [];
    const AI = { run: async (_: string, body: { messages: Array<{ content: unknown }> }) => ({ response: Array.isArray(body.messages[1].content) ? blind() : JSON.stringify(JUDGE_OK) }) };
    return { ...await findPlannedPhoto({ DB: db, IMAGES: media.images, MEDIA_BUCKET: media.bucket, MEDIA_PUBLIC_URL: "https://media.example", AI } as never, { id: 1, title: "Raphaël Glucksmann franchit une étape", published_at: "2026-12-29 10:00:00" }, { people: ["Raphaël Glucksmann"], subjects: [], scenes: [] }, trace), trace: trace.join(" | ") }; };
  try {
    const one = await run(() => ++views === 1 ? '{"subject": "a man", "readable_text": "PLACE PUBL' : JSON.stringify(BLIND_OK));
    assert.ok(one.found, one.trace); assert.match(one.trace, /réponse illisible, photo suivante/);
    const none = await run(() => "illisible"); assert.deepEqual([none.found, none.technical], [null, true], "jamais une autorisation, et nouvelle tentative plus tard");
    const down = await run(() => { views++; throw new Error("AI_DOWN"); }); assert.deepEqual([down.found, views], [null, 1], "vraie panne : inutile d'insister");
  } finally { globalThis.fetch = original; }
});

test("recadrage : une photo 3:2 garde le haut de l'image (tête du réalisateur coupée), une photo haute suit le visage", () => {
  const [wide] = cropGravities(3840, 2560) as [{ y: number }, unknown];
  const removedAbove = (2560 - 3840 * 9 / 16) * wide.y / 2560;
  assert.ok(removedAbove < 0.03, "moins de 3 % retirés en haut");
  assert.equal(cropGravities(2852, 3600)[0], "face");
  assert.equal(cropGravities(3840, 1600)[0], "auto");
});

test("budget IA : la consommation réelle remplace l'estimation, sans mesure l'estimation reste", async () => {
  const { sqlite, db } = memoryD1();
  assert.equal(Math.round(mistralNeurons({ usage: { prompt_tokens: 798756, completion_tokens: 163088 } })!), 33695, "mesure Cloudflare du 29/12/2026");
  await recordNeurons(db, "illustration_facts", 600, true);
  await settleNeurons(db, "illustration_facts", 600, { usage: { prompt_tokens: 5000, completion_tokens: 900 } });
  const row = () => sqlite.prepare("SELECT ROUND(neurons) n, calls c FROM workers_ai_usage WHERE stage = 'illustration_facts'").get() as { n: number; c: number };
  assert.deepEqual({ ...row() }, { n: 205, c: 1 });
  await settleNeurons(db, "illustration_facts", 600, { response: "{}" }); assert.equal(row().n, 205);
});
