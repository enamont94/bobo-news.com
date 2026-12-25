import test from "node:test";
import assert from "node:assert/strict";
import { fetchCatalogue } from "../src/media/photo-engine";
import { planFromBrief, resolveSubjects, searchPhotos } from "../src/media/visual-search";
import { parsePhotoReview, reviewPhoto } from "../src/media/photo-review";
import { findPlannedPhoto } from "../src/media/photo-retrofit";
import { addArticle, fakeMedia, memoryD1 } from "./helpers-illustration";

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
  assert.equal(technical, false); assert.equal(asked.length, 2, "deux requêtes suffisent");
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

test("photo trouvée : contrôlée sans notre logo, recherche plafonnée, contrôleur en panne = aucune publication", async () => {
  const { sqlite, db } = memoryD1(); addArticle(sqlite, 1); const media = fakeMedia(); const original = globalThis.fetch;
  const jpeg = new Uint8Array(4000); jpeg.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x07, 0xd0, 0x0b, 0xb8, 0x03]);
  let api = 0; let answer: unknown = { relevant: true, photo: true, mediaLogo: false, overlayText: false, synthetic: false, confidence: 1 };
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = decodeURIComponent(String(input).replace(/\+/g, " "));
    if (url.startsWith("https://upload.wikimedia.org/")) return new Response(jpeg, { headers: { "content-type": "image/jpeg", "content-length": "4000" } });
    api++;
    if (/titles=/.test(url)) return Response.json(wiki("Palais Bourbon", "Q190063"));
    return Response.json(/P180=Q190063/.test(url) ? pages(page(1, "Palais Bourbon", { DateTimeOriginal: "2023-05-01" })) : {});
  }) as typeof fetch;
  const env = { DB: db, IMAGES: media.images, MEDIA_BUCKET: media.bucket, MEDIA_PUBLIC_URL: "https://media.example", AI: { run: async () => { if (answer instanceof Error) throw answer; return { response: JSON.stringify(answer) }; } } } as never;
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
