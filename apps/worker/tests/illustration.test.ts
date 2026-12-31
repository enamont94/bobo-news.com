import { assignEditorialVisual } from "../src/media/editorial-visual";
import test from "node:test";
import assert from "node:assert/strict";
import { buildImagePrompt, parseBrief } from "../src/media/illustration/brief";
import { AI_MENTION } from "../src/media/illustration/config";
import { illustrateArticle, publicationFactHold } from "../src/media/illustration/orchestrator";
import { parseSecondOpinion, parseVerdict } from "../src/media/illustration/quality";
import { VARIANTS } from "../src/media/illustration/render";
import { adjustSpend, ensureIllustrationSchema, isHeldForFactCheck, reserveSpend, resetIllustrationSchemaForTests } from "../src/media/illustration/store";
import { auditBatch, nextRepairs, recordDefects, repairArticle, rollbackArticle } from "../src/media/illustration/audit";
import { illustrationAdmin, illustrationSweep } from "../src/media/illustration/admin";
import { hasPublicationPhoto } from "../src/media/publication-photo";
import { resolveAndPersistArticleImage } from "../src/media/article-image-pipeline";
import { BODY, BRIEF, GOOD, addArticle, fakeMedia, geminiFetch, memoryD1, secondAi } from "./helpers-illustration";

function setup(options: { ai?: unknown; env?: Record<string, string>; size?: { width: number; height: number } } = {}) {
  resetIllustrationSchemaForTests();
  const { sqlite, db } = memoryD1(); const media = fakeMedia(options.size);
  const env = { DB: db, MEDIA_BUCKET: media.bucket, IMAGES: media.images, MEDIA_PUBLIC_URL: "https://media.example/media", AI: options.ai ?? secondAi(), WORKERS_AI_DAILY_NEURONS: "120000", GEMINI_API_KEY: "k-test", IMAGE_SOURCE_MODE: "licensed", ...options.env } as any;
  return { sqlite, db, media, env, one: (sql: string) => sqlite.prepare(sql).get() as any, many: (sql: string) => sqlite.prepare(sql).all() as any[] };
}

test("article validé : 6 déclinaisons, mention IA, provenance complète, publication autorisée", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  const g = geminiFetch({});
  try {
    const result = await illustrateArticle(t.env, "article_drafts", 1, []);
    assert.equal(result.status, "accepted");
    const row = t.one("SELECT * FROM article_drafts WHERE id = 1");
    assert.equal(row.image_credit, AI_MENTION);
    assert.equal(AI_MENTION, "Illustration générée par intelligence artificielle — Bobo News");
    assert.match(row.image_url, /^https:\/\/media\.example\/media\/articles\/1\/gen-[0-9a-f]{16}\/article\.webp$/);
    assert.doesNotMatch(`${row.image_credit} ${row.image_source} ${row.image_alt}`, /wikimedia|afp|reuters|getty/i);
    assert.equal(row.image_source_page, null);
    assert.equal(await hasPublicationPhoto(t.db, "article_drafts", 1), true);
    const generation = t.one("SELECT * FROM image_generations");
    assert.equal(generation.status, "accepted"); assert.equal(generation.score, 98); assert.equal(generation.model, "gemini-nano-banana-3");
    assert.ok(generation.prompt && generation.created_at && JSON.parse(generation.qa_json).second.related);
    // Original : octets exacts du fournisseur (dernière image, pas l'ébauche « thought »).
    assert.match(new TextDecoder().decode(t.media.files.get(generation.raw_key)!.bytes), /^final-1-/);
    for (const variant of VARIANTS) assert.ok([...t.media.files.keys()].some((key) => key.endsWith(`/${variant.file}`)), variant.file);
    assert.equal(g.calls.other.length, 0, "aucune recherche de photo");
    assert.deepEqual([...g.calls.keys], ["k-test"]);
    assert.deepEqual(g.calls.image[0].body.generationConfig, { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "16:9", imageSize: "2K" } });
  } finally { g.restore(); }
});

test("formats demandés, et chaque déclinaison porte la mention", () => {
  const size = Object.fromEntries(VARIANTS.map((item) => [item.file, `${item.width}x${item.height}`]));
  assert.deepEqual(size, { "article.webp": "1200x675", "og.jpg": "1200x630", "instagram.jpg": "1080x1350", "story.jpg": "1080x1920", "studio.jpg": "1600x900", "thumb-800.webp": "800x450", "thumb-480.webp": "480x270" });
  for (const variant of VARIANTS) assert.ok(variant.label.png.length > 100 && (variant.labelWidth ?? variant.label.width) < variant.width);
});

test("94/100 refusé, défauts renvoyés au générateur, puis accepté", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  const g = geminiFetch({ verdicts: [{ ...GOOD, defects: [{ criterion: "context", severity: "minor", what: "The sash has the wrong colours." }, { criterion: "visual", severity: "minor", what: "Flat light." }, { criterion: "identity", severity: "minor", what: "Slightly artificial." }] }, GOOD] });
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted");
    assert.deepEqual(t.many("SELECT attempt, status, score, reject_reason FROM image_generations ORDER BY attempt").map((row) => ({ ...row })), [{ attempt: 1, status: "rejected", score: 94, reject_reason: "SCORE_94" }, { attempt: 2, status: "accepted", score: 98, reject_reason: null }]);
    assert.match(g.calls.image[1].body.contents[0].parts[0].text, /The sash has the wrong colours/);
  } finally { g.restore(); }
});

test("incohérence majeure : rejet même à 100/100, trois essais au plus, y compris entre deux passages", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  const g = geminiFetch({ verdicts: [{ ...GOOD, context: 25, visual: 15, misleading_event: true }] });
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "exhausted");
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "exhausted");
    assert.equal(g.calls.image.length, 3);
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, null);
  } finally { g.restore(); }
});

test("veto du second contrôleur (autre éditeur)", async () => {
  const t = setup({ ai: secondAi({ observed: "a beach", related: false, misleading: false, lettering: false, reason: "beach" }) }); addArticle(t.sqlite, 1);
  const g = geminiFetch({});
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "exhausted");
    assert.equal(t.one("SELECT reject_reason FROM image_generations").reject_reason, "VETO_UNRELATED");
  } finally { g.restore(); }
});

test("contrôleur en panne : rien n'est publié, l'image déjà payée est reprise sans nouvelle génération", async () => {
  const ai = secondAi(new Error("down")); const t = setup({ ai }); addArticle(t.sqlite, 1);
  const g = geminiFetch({});
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "unavailable");
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, null);
    t.env.AI = secondAi();
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted");
    assert.equal(g.calls.image.length, 1);
  } finally { g.restore(); }
});

test("fait central non confirmé : aucune image, publication bloquée jusqu'à la validation humaine", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  const g = geminiFetch({ brief: [{ ...BRIEF, fact_status: "unverified", unverified_claims: ["The minister resigned."] }] });
  try {
    const result = await resolveAndPersistArticleImage(t.env, { id: "1", title: "x" }, "article_drafts", { forceSearch: true });
    assert.equal(result.status, "fact-check-required");
    assert.equal(g.calls.image.length, 0); assert.equal(g.calls.other.length, 0);
    assert.equal(t.one("SELECT publication_blocked_reason AS r FROM article_drafts").r, "FACT_CHECK_REQUIRED");
    assert.equal(await isHeldForFactCheck(t.db, "draft:1"), true);
    const tasks: any[] = [];
    assert.equal((await illustrationAdmin.act(t.env, "approve-facts", { articleId: 1 }, async (task) => tasks.push(task))).status, 200);
    assert.equal(await isHeldForFactCheck(t.db, "draft:1"), false);
    assert.equal(tasks[0].type, "image_backfill");
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted");
    assert.match(g.calls.image[0].body.contents[0].parts[0].text, /MUST NOT APPEAR[\s\S]*The minister resigned/);
  } finally { g.restore(); }
});

test("plafond de dépenses : réservation atomique, backfill séparé, mois compris", async () => {
  const t = setup(); await ensureIllustrationSchema(t.db);
  const caps = { daily: 0.3, monthly: 0.5, backfill: 0.1 };
  const wins = (await Promise.all(Array.from({ length: 10 }, () => reserveSpend(t.db, 0.1, caps, false, "2026-12-25")))).filter(Boolean).length;
  assert.equal(wins, 3);
  await adjustSpend(t.db, -0.1, false, false, "2026-12-25");
  assert.equal(await reserveSpend(t.db, 0.1, caps, true, "2026-12-25"), true);
  assert.equal(await reserveSpend(t.db, 0.1, caps, true, "2026-12-26"), true);
  assert.equal(await reserveSpend(t.db, 0.1, caps, true, "2026-12-26"), false, "part du catalogue épuisée");
  assert.equal(await reserveSpend(t.db, 0.1, caps, false, "2026-12-26"), true);
  assert.equal(await reserveSpend(t.db, 0.1, caps, false, "2026-12-26"), false, "plafond mensuel");
});

test("budget nul : aucun appel à Google", async () => {
  const t = setup({ env: { GEMINI_IMAGE_DAILY_USD: "0" } }); addArticle(t.sqlite, 1);
  const g = geminiFetch({});
  try {
    const result = await illustrateArticle(t.env, "article_drafts", 1, []);
    assert.deepEqual([result.status, (result as any).reason], ["unavailable", "GEMINI_BUDGET_REACHED"]);
    assert.equal(g.calls.image.length + g.calls.text.length, 0);
  } finally { g.restore(); }
});

test("modèle retiré (404) : modèle suivant ; clé refusée (403) : pause sans essai consommé", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  let g = geminiFetch({ image: (_n, model) => model === "gemini-nano-banana-3" ? new Response("{}", { status: 404 }) : null });
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted");
    assert.equal(t.one("SELECT model FROM image_generations").model, "gemini-3-pro-image");
  } finally { g.restore(); }
  addArticle(t.sqlite, 2);
  g = geminiFetch({ image: () => new Response(JSON.stringify({ error: { message: "API key not valid" } }), { status: 403 }) });
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 2, [])).status, "unavailable");
    assert.equal(t.one("SELECT COUNT(*) AS n FROM image_generations WHERE article_key = 'draft:2'").n, 0);
  } finally { g.restore(); }
});

test("format incorrect refusé avant tout contrôle payant", async () => {
  const t = setup({ size: { width: 1024, height: 1024 } }); addArticle(t.sqlite, 1);
  const g = geminiFetch({});
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "exhausted");
    assert.equal(g.calls.text.length, 1, "brief seulement");
  } finally { g.restore(); }
});

test("texte modifié pendant la génération : l'image n'est pas publiée", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  const g = geminiFetch({ image: () => { t.sqlite.exec("UPDATE article_drafts SET title = 'Autre sujet'"); return null; } });
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "unavailable");
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, null);
  } finally { g.restore(); }
});

test("sans clé : le générateur est inactif et le repli générique identifié est publié", async () => {
  const t = setup({ env: { GEMINI_API_KEY: "", PHOTO_EDITORIAL_FALLBACK: "on" } }); addArticle(t.sqlite, 1);
  t.env.AI = undefined;
  const g = geminiFetch({});
  try {
    const result = await resolveAndPersistArticleImage(t.env, { id: "1", title: "Des maires refusent la prime du gouvernement", category: "politique" }, "article_drafts", { forceSearch: true });
    assert.equal(result.status, "editorial");
    assert.equal(g.calls.image.length + g.calls.text.length, 0);
    assert.match(t.one("SELECT image_credit FROM article_drafts").image_credit, /Bobo News/);
    assert.equal(await hasPublicationPhoto(t.db, "article_drafts", 1), true);
  } finally { g.restore(); }
});

test("image déjà validée : jamais régénérée ni soumise au relecteur de photos", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  const g = geminiFetch({});
  try {
    const input = { id: "1", title: "x" };
    assert.equal((await resolveAndPersistArticleImage(t.env, input, "article_drafts", { forceSearch: true })).status, "generated");
    assert.equal((await resolveAndPersistArticleImage(t.env, input, "article_drafts", { forceSearch: true })).status, "kept");
    assert.equal(g.calls.image.length, 1);
    // Brouillon réécrit : l'ancienne image n'est pas gardée.
    const before = t.one("SELECT featured_image_media_id AS id, status FROM article_drafts");
    t.sqlite.exec("UPDATE article_drafts SET title = 'Une gare rénovée à Metz'");
    assert.equal((await resolveAndPersistArticleImage(t.env, input, "article_drafts", { forceSearch: true })).status, before.status === "published" ? "kept" : "generated");
    if (before.status !== "published") assert.notEqual(t.one("SELECT featured_image_media_id AS id FROM article_drafts").id, before.id);
  } finally { g.restore(); }
});

test("audit du catalogue : fausse attribution et doublon détectés, image remplacée puis retour arrière", async () => {
  const t = setup();
  t.sqlite.exec("INSERT INTO media_assets (id, original_provider, rights_status, public_url_article) VALUES ('m1','serper','pending_review','https://media.example/media/a.webp')");
  const photo = { status: "published", image_url: "https://media.example/media/a.webp", featured_image_media_id: "m1", image_credit: "Wikimedia Commons", image_kind: "specific" };
  addArticle(t.sqlite, 1, { ...photo, published_at: "2026-12-01" }); addArticle(t.sqlite, 2, { ...photo, published_at: "2026-12-02" });
  (t.media.files as Map<string, any>).set("a.webp", { bytes: new Uint8Array(2000).fill(1).buffer, options: {} });
  const g = geminiFetch({});
  try {
    assert.equal((await auditBatch(t.env, 10)).audited, 2);
    assert.deepEqual(t.many("SELECT article_id, reasons, action FROM image_audits ORDER BY 1").map((row) => ({ ...row })), [
      { article_id: 1, reasons: "FALSE_ATTRIBUTION,RIGHTS_UNVERIFIED", action: "repair" }, { article_id: 2, reasons: "FALSE_ATTRIBUTION,RIGHTS_UNVERIFIED,DUPLICATE", action: "repair" }]);
    assert.equal((await auditBatch(t.env, 10)).audited, 0, "un article inchangé n'est pas réaudité");
    assert.deepEqual(await nextRepairs(t.db, 5), [2, 1]);
    assert.equal(await repairArticle(t.env, 2), "replaced");
    assert.equal(await repairArticle(t.env, 2), "skipped");
    assert.match(t.one("SELECT image_url FROM article_drafts WHERE id = 2").image_url, /gen-/);
    assert.ok(t.one("SELECT backfill_usd AS n FROM image_generation_budget").n > 0);
    assert.equal(await rollbackArticle(t.db, 2), true);
    assert.equal(t.one("SELECT image_url FROM article_drafts WHERE id = 2").image_url, photo.image_url);
    const page = await (await illustrationAdmin.status(t.env)).json() as any;
    assert.equal(page.ok, true); assert.equal(page.recent.length, 1); assert.ok(!JSON.stringify(page).includes("k-test"), "la clé n'est jamais exposée");
  } finally { g.restore(); }
});

test("audit : photo hors sujet dont la régénération échoue → visuel générique, jamais laissée en ligne", async () => {
  const t = setup({ ai: secondAi({ observed: "a river", related: false, misleading: true, lettering: false, reason: "river" }) });
  t.sqlite.exec("INSERT INTO media_assets (id, original_provider, rights_status) VALUES ('m1','wikimedia-commons','authorized')");
  addArticle(t.sqlite, 1, { status: "published", image_url: "https://media.example/media/a.webp", featured_image_media_id: "m1", image_credit: "X / Wikimedia Commons", image_kind: "specific" });
  (t.media.files as Map<string, any>).set("a.webp", { bytes: new Uint8Array(2000).fill(1).buffer, options: {} });
  const g = geminiFetch({});
  try {
    await auditBatch(t.env);
    assert.equal(t.one("SELECT reasons FROM image_audits").reasons, "MISLEADING,UNRELATED");
    assert.equal(await repairArticle(t.env, 1), "generic");
    assert.equal(t.one("SELECT image_kind FROM article_drafts").image_kind, "editorial");
  } finally { g.restore(); }
});

test("audit : relecteur indisponible → aucun verdict enregistré", async () => {
  const t = setup({ ai: secondAi(new Error("down")) });
  addArticle(t.sqlite, 1, { status: "published", image_url: "https://media.example/media/a.webp", image_kind: "specific" });
  (t.media.files as Map<string, any>).set("a.webp", { bytes: new Uint8Array(2000).fill(1).buffer, options: {} });
  const g = geminiFetch({});
  try {
    for (let i = 0; i < 5; i++) assert.deepEqual(await auditBatch(t.env), { audited: 0, failed: 1 });
    assert.equal(t.one("SELECT action FROM image_audits").action, "retry", "une panne générale ne condamne aucun article");
  } finally { g.restore(); }
});

test("réponse illisible du second contrôleur : l'audit continue, la génération n'est jamais validée", async () => {
  const t = setup({ ai: { run: async () => ({ response: '{"observed":"no signs of, no signs of' }) } });
  for (const id of [1, 2]) addArticle(t.sqlite, id, { status: "published", image_url: `https://media.example/media/${id}.webp`, image_kind: "specific" });
  for (const id of [1, 2]) (t.media.files as Map<string, any>).set(`${id}.webp`, { bytes: new Uint8Array(2000).fill(1).buffer, options: {} });
  const g = geminiFetch({});
  try {
    assert.deepEqual(await auditBatch(t.env), { audited: 2 });
    assert.ok(t.many("SELECT action, reasons FROM image_audits").every((row) => row.action === "unreviewed" || row.reasons), "jamais « ok » sans contrôle");
    addArticle(t.sqlite, 3);
    assert.equal((await illustrateArticle(t.env, "article_drafts", 3, [])).status, "exhausted");
    assert.deepEqual(t.many("SELECT DISTINCT status, reject_reason FROM image_generations").map((row) => ({ ...row })), [{ status: "rejected", reject_reason: "SECOND_REVIEW_UNUSABLE" }]);
  } finally { g.restore(); }
});

test("contrôles déterministes : agences de presse et image IA sans mention", () => {
  const base = { id: 1, title: "", image_url: "u", image_kind: "specific", image_credit: "Bobo News", image_source: "", featured_image_locked: 0, provider: "wikimedia-commons", rights_status: "authorized", duplicate_of: null };
  assert.deepEqual(recordDefects(base), []);
  assert.deepEqual(recordDefects({ ...base, image_credit: "Photo AFP" }), ["FALSE_ATTRIBUTION"]);
  assert.deepEqual(recordDefects({ ...base, image_kind: "generated" }), ["FALSE_ATTRIBUTION"]);
  assert.deepEqual(recordDefects({ ...base, image_url: null }), ["NO_IMAGE"]);
});

test("réponses incomplètes ou hors barème : jamais une validation", () => {
  const defect = (criterion: string, severity: string, what = "x") => ({ criterion, severity, what });
  assert.equal(parseVerdict({ ...GOOD, defects: undefined }), null);
  assert.equal(parseVerdict({ ...GOOD, defects: [defect("style", "minor")] }), null);
  assert.equal(parseVerdict({ ...GOOD, defects: [defect("visual", "toString")] }), null);
  assert.equal(parseVerdict({ ...GOOD, defects: [defect("visual", "minor", " ")] }), null);
  assert.equal(parseVerdict({ ...GOOD, defects: [] })!.score, 100);
  assert.equal(parseVerdict({ ...GOOD, logo: undefined }), null);
  assert.equal(parseVerdict({ ...GOOD, defects: [defect("visual", "minor"), defect("relevance", "minor")] })!.score, 96);
  assert.equal(parseVerdict({ ...GOOD, defects: [defect("visual", "minor"), defect("relevance", "minor"), defect("identity", "minor")] })!.accepted, false, "trois défauts mineurs : 94, refusée");
  assert.equal(parseVerdict({ ...GOOD, defects: [defect("identity", "clear")] })!.accepted, false, "un défaut net suffit");
  assert.equal(parseVerdict({ ...GOOD, defects: [defect("identity", "serious")] })!.reason, "SERIOUS_DEFECT");
  assert.equal(parseVerdict({ ...GOOD, text_or_watermark: true, defects: [] })!.accepted, false, "rejet immédiat même sans autre défaut");
  assert.equal(parseSecondOpinion({ response: '{"related":true}' }), null);
  assert.equal(parseBrief({ ...BRIEF, visual_subject: "" }, true), null);
});

test("brief : sans source ou avec une personne, traitement conceptuel ; prompt complet", () => {
  assert.equal(parseBrief(BRIEF, true)!.treatment, "photographic");
  assert.deepEqual([parseBrief(BRIEF, false)!.factStatus, parseBrief(BRIEF, false)!.treatment], ["unsourced", "conceptual"]);
  assert.equal(parseBrief({ ...BRIEF, people: ["Jean Dupont"] }, true)!.treatment, "conceptual");
  const prompt = buildImagePrompt({ title: "T1", summary: "S1", content: BODY, category: "Sport", publishedAt: null }, parseBrief(BRIEF, true)!);
  for (const part of ["senior editorial visual director working for Bobo News", "ARTICLE TITLE: T1", "ARTICLE SUMMARY: S1", "VERIFIED FACTS:", "VISUAL SUBJECT: A French rural", "exact sport", "No typography", "16:9 aspect ratio"]) assert.ok(prompt.includes(part), part);
});

// Constats de l'audit indépendant.
const photo = (id: number, extra: Record<string, unknown> = {}) => ({ status: "published", published_at: "2026-12-0" + id, image_url: `https://media.example/media/${id}.webp`, image_kind: "specific", ...extra });
const file = (t: ReturnType<typeof setup>, ...ids: number[]) => ids.forEach((id) => (t.media.files as Map<string, any>).set(`${id}.webp`, { bytes: new Uint8Array(2000).fill(id).buffer, options: {} }));

test("audit : une image qui fait échouer le contrôleur ne bloque pas les autres", async () => {
  let calls = 0;
  const t = setup({ ai: { run: async (_: string, body: any) => { calls++; if (JSON.stringify(body).includes("Article piège")) throw new Error("400"); return { response: JSON.stringify({ observed: "x", related: true, misleading: false, lettering: false, reason: "" }) }; } } });
  addArticle(t.sqlite, 9, photo(9, { title: "Article piège" })); for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) addArticle(t.sqlite, id, photo(id)); file(t, 1, 2, 3, 4, 5, 6, 7, 8, 9);
  const g = geminiFetch({});
  try {
    for (let i = 0; i < 6; i++) await auditBatch(t.env);
    assert.equal(t.one("SELECT COUNT(*) n FROM image_audits WHERE action NOT IN ('retry')").n >= 8, true);
    assert.ok(t.one("SELECT attempts FROM image_audits WHERE article_id = 9").attempts >= 1);
  } finally { g.restore(); }
});

test("réparation : images verrouillées ou changées quittent la file", async () => {
  const t = setup(); await ensureIllustrationSchema(t.db);
  const queue = (id: number, url = `https://media.example/media/${id}.webp`) => t.sqlite.prepare("INSERT INTO image_audits (article_id, image_url, verdict, reasons, action) VALUES (?, ?, '{}', 'UNRELATED', 'repair')").run(id, url);
  for (const id of [6, 7, 8]) { addArticle(t.sqlite, id, photo(id, id === 8 ? {} : { featured_image_locked: 1 })); queue(id, id === 8 ? "autre" : undefined); }
  addArticle(t.sqlite, 1, photo(1)); queue(1);
  assert.deepEqual(await nextRepairs(t.db), [8, 7, 6]);
  for (const id of await nextRepairs(t.db)) assert.equal(await repairArticle(t.env, id), "skipped");
  assert.deepEqual(await nextRepairs(t.db), [1]);
  assert.equal((await illustrationAdmin.act(t.env, "regenerate", { articleId: 7 }, async () => undefined)).status, 409);
});

test("réparation interrompue : l'essai est compté, la file avance", async () => {
  const t = setup(); await ensureIllustrationSchema(t.db); addArticle(t.sqlite, 1, photo(1));
  t.sqlite.exec("INSERT INTO image_audits (article_id, image_url, verdict, reasons, action) VALUES (1, 'https://media.example/media/1.webp', '{}', 'UNRELATED', 'repair')");
  const g = geminiFetch({ image: () => new Response("{}", { status: 500 }) });
  t.env.MEDIA_BUCKET = { ...(t.env.MEDIA_BUCKET as object), put: async () => { throw new Error("R2"); } };
  try { await repairArticle(t.env, 1).catch(() => undefined); assert.ok(t.one("SELECT attempts FROM image_audits").attempts >= 1); } finally { g.restore(); }
});

test("article dépublié pour sa photo : remis en ligne avec l'illustration", async () => {
  const t = setup(); addArticle(t.sqlite, 1, { published_at: "2026-12-20", publication_blocked_reason: "PHOTO_REJECTED" });
  const g = geminiFetch({});
  try {
    const row = t.one("SELECT * FROM article_drafts");
    assert.equal((await resolveAndPersistArticleImage(t.env, { ...row, id: "1" }, "article_drafts", {})).status, "generated");
    const after = t.one("SELECT status, publication_blocked_reason AS reason FROM article_drafts");
    assert.deepEqual({ ...after }, { status: "published", reason: null });
  } finally { g.restore(); }
});

test("budget : chaque envoi compte, y compris après un délai dépassé", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  const g = geminiFetch({ image: (n) => { if (n === 1) throw new Error("timeout"); return null; } });
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted");
    assert.equal(g.calls.image.length, 2);
    assert.ok(Math.abs(t.one("SELECT spent_usd FROM image_generation_budget").spent_usd - (2 * 0.0504 + 2 * 0.005)) < 1e-6);
  } finally { g.restore(); }
});

test("image verrouillée pendant la génération : jamais écrasée", async () => {
  const t = setup(); addArticle(t.sqlite, 1, photo(1));
  const g = geminiFetch({ image: () => { t.sqlite.exec("UPDATE article_drafts SET image_url = 'choix-humain', featured_image_locked = 1"); return null; } });
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).reason, "IMAGE_LOCKED");
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, "choix-humain");
    const calls = g.calls.image.length;
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).reason, "IMAGE_LOCKED");
    assert.equal(g.calls.image.length, calls, "aucune dépense pour une image verrouillée");
  } finally { g.restore(); }
});

test("faits à vérifier : l'image trompeuse est retirée tout de suite, et récupérable", async () => {
  const t = setup({ ai: secondAi({ observed: "x", related: false, misleading: true, lettering: false, reason: "wrong" }) });
  addArticle(t.sqlite, 1, photo(1)); file(t, 1);
  const g = geminiFetch({ brief: [{ ...BRIEF, fact_status: "unverified", verified_facts: [], unverified_claims: ["c"] }] });
  try {
    await auditBatch(t.env);
    assert.equal(t.one("SELECT action FROM image_audits").action, "fact_check");
    assert.equal(t.one("SELECT image_kind FROM article_drafts").image_kind, "editorial");
    assert.equal(await rollbackArticle(t.db, 1), true);
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, "https://media.example/media/1.webp");
  } finally { g.restore(); }
});

test("publication automatique : faits vérifiés obligatoires, relais si Gemini est à court de budget", async () => {
  const none = setup({ env: { GEMINI_IMAGE_DAILY_USD: "0" } }); addArticle(none.sqlite, 1);
  const g = geminiFetch({});
  try {
    assert.equal(await publicationFactHold(none.env, 1), "FACT_CHECK_PENDING", "aucun moteur ne répond correctement : pas de publication");
    const relay = setup({ env: { GEMINI_IMAGE_DAILY_USD: "0" }, ai: secondAi(BRIEF) }); addArticle(relay.sqlite, 1);
    assert.equal(await publicationFactHold(relay.env, 1), null);
    const doubt = setup({ env: { GEMINI_IMAGE_DAILY_USD: "0" }, ai: secondAi({ ...BRIEF, fact_status: "unverified" }) }); addArticle(doubt.sqlite, 1);
    assert.equal(await publicationFactHold(doubt.env, 1), "FACT_CHECK_REQUIRED");
    const bare = setup({ env: { GEMINI_IMAGE_DAILY_USD: "0" }, ai: secondAi(BRIEF) }); addArticle(bare.sqlite, 1, { cluster_id: null, publication_blocked_reason: "FACT_CHECK_REQUIRED" });
    assert.equal(await publicationFactHold(bare.env, 1), "FACT_CHECK_REQUIRED", "aucune source");
    assert.equal((await illustrationAdmin.act(bare.env, "approve-facts", { articleId: 1 }, async () => undefined)).status, 200);
    assert.equal(await publicationFactHold(bare.env, 1), null, "approuvé par une personne");
    const off = setup({ env: { GEMINI_API_KEY: "" } }); addArticle(off.sqlite, 1);
    assert.equal(await publicationFactHold(off.env, 1), null, "sans clé, la publication existante continue");
    assert.equal(g.calls.text.length + g.calls.image.length, 0);
  } finally { g.restore(); }
});

test("budget presque atteint : les images s'arrêtent, la vérification des faits continue", async () => {
  const t = setup({ env: { GEMINI_IMAGE_DAILY_USD: "3" } }); addArticle(t.sqlite, 1);
  const g = geminiFetch({ brief: [BRIEF] });
  try {
    await ensureIllustrationSchema(t.db);
    t.sqlite.exec("INSERT INTO image_generation_budget (day, spent_usd) VALUES (date('now'), 2.75)");
    assert.equal(await publicationFactHold(t.env, 1), null);
    const result = await illustrateArticle(t.env, "article_drafts", 1, []);
    assert.equal(result.status, "unavailable"); assert.equal(g.calls.image.length, 0);
  } finally { g.restore(); }
});

test("article publié sans image : repéré par l'audit, puis illustré", async () => {
  const t = setup(); addArticle(t.sqlite, 1, { status: "published", published_at: "2026-12-20", image_url: null });
  const g = geminiFetch({});
  try {
    const queued: any[] = [];
    await illustrationSweep(t.env, async (task) => { queued.push(task); });
    assert.deepEqual(queued.map((task) => [task.type, task.article_id]), [["illustration_repair", 1]]);
    assert.equal(await repairArticle(t.env, 1), "replaced");
    const row = t.one("SELECT image_url, image_kind, image_credit, status FROM article_drafts");
    assert.match(row.image_url, /\/gen-[0-9a-f]{16}\/article\.webp$/);
    assert.deepEqual([row.image_kind, row.image_credit, row.status], ["generated", "Illustration générée par intelligence artificielle — Bobo News", "published"]);
  } finally { g.restore(); }
});

// Constats du deuxième audit.
test("article dépublié : revient en ligne aussi avec le visuel générique", async () => {
  const t = setup({ env: { PHOTO_EDITORIAL_FALLBACK: "on", GEMINI_IMAGE_DAILY_USD: "0" } }); addArticle(t.sqlite, 1, { published_at: "2026-12-20", publication_blocked_reason: "PHOTO_REJECTED" });
  const g = geminiFetch({});
  try {
    const result = await resolveAndPersistArticleImage(t.env, { ...t.one("SELECT * FROM article_drafts"), id: "1" }, "article_drafts", {});
    assert.equal(result.status, "editorial");
    assert.deepEqual({ ...t.one("SELECT status, publication_blocked_reason AS reason, image_kind AS kind FROM article_drafts") }, { status: "published", reason: null, kind: "editorial" });
  } finally { g.restore(); }
});

test("image verrouillée pendant le traitement : aucun repli ne la remplace", async () => {
  const t = setup({ env: { PHOTO_EDITORIAL_FALLBACK: "on" } }); addArticle(t.sqlite, 1);
  const g = geminiFetch({ image: () => { t.sqlite.exec("UPDATE article_drafts SET image_url = 'choix-humain', featured_image_locked = 1"); return null; } });
  try {
    assert.equal((await resolveAndPersistArticleImage(t.env, { ...t.one("SELECT * FROM article_drafts"), id: "1" }, "article_drafts", {})).status, "locked");
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, "choix-humain");
    await assert.rejects(assignEditorialVisual(t.env, "article_drafts", 1, { title: "x" }), /IMAGE_LOCKED/);
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, "choix-humain");
  } finally { g.restore(); }
});

test("budget : une réponse 200 illisible reste comptée", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  const g = geminiFetch({ image: () => new Response("{coupé", { status: 200 }) });
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "unavailable");
    assert.ok(t.one("SELECT spent_usd FROM image_generation_budget").spent_usd >= g.calls.image.length * 0.0504);
  } finally { g.restore(); }
});

test("vérification illisible : relais, puis décision humaine après trois échecs, sans payer sans fin", async () => {
  const relay = setup({ ai: secondAi(BRIEF) }); addArticle(relay.sqlite, 1);
  const g = geminiFetch({ brief: ["illisible"] });
  try {
    assert.equal(await publicationFactHold(relay.env, 1), null);
    const t = setup(); addArticle(t.sqlite, 1); const before = g.calls.text.length;
    const seen = []; for (let i = 0; i < 6; i++) seen.push(await publicationFactHold(t.env, 1));
    assert.deepEqual(seen, ["FACT_CHECK_PENDING", "FACT_CHECK_PENDING", ...Array(4).fill("FACT_CHECK_REQUIRED")]);
    assert.equal(g.calls.text.length - before, 3);
    assert.equal((await illustrationAdmin.act(t.env, "approve-facts", { articleId: 1 }, async () => undefined)).status, 200);
    assert.equal(await publicationFactHold(t.env, 1), null);
  } finally { g.restore(); }
});

test("texte corrigé : vérifié de nouveau au lieu de garder l'ancien verdict", async () => {
  const t = setup(); addArticle(t.sqlite, 1);
  const g = geminiFetch({ brief: [{ ...BRIEF, fact_status: "unverified" }, BRIEF] });
  try {
    assert.equal(await publicationFactHold(t.env, 1), "FACT_CHECK_REQUIRED");
    t.sqlite.exec("UPDATE article_drafts SET content = content || ' Texte corrigé.'");
    assert.equal(await publicationFactHold(t.env, 1), null);
  } finally { g.restore(); }
});

test("image trompeuse : remplacée par le visuel générique après trois pannes, l'original reste récupérable", async () => {
  const t = setup(); await ensureIllustrationSchema(t.db); addArticle(t.sqlite, 1, photo(1));
  t.sqlite.exec("INSERT INTO image_audits (article_id, image_url, verdict, reasons, action) VALUES (1, 'https://media.example/media/1.webp', '{}', 'UNRELATED', 'repair')");
  const g = geminiFetch({ verdicts: ["illisible"] });
  try {
    assert.deepEqual([await repairArticle(t.env, 1), await repairArticle(t.env, 1), await repairArticle(t.env, 1)], ["repair", "repair", "generic"]);
    assert.equal(t.one("SELECT image_kind FROM article_drafts").image_kind, "editorial");
  } finally { g.restore(); }
  const ok = geminiFetch({});
  try {
    await illustrationAdmin.act(t.env, "regenerate", { articleId: 1 }, async () => undefined);
    assert.equal(await repairArticle(t.env, 1), "replaced");
    assert.equal(await rollbackArticle(t.db, 1), true);
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, "https://media.example/media/1.webp");
  } finally { ok.restore(); }
});

test("audit : une image illisible seule dans la file finit par être confiée à une personne", async () => {
  const t = setup({ ai: secondAi(new Error("panne")) }); addArticle(t.sqlite, 1, photo(1)); file(t, 1);
  const g = geminiFetch({});
  try { for (let i = 0; i < 30; i++) await auditBatch(t.env); assert.equal(t.one("SELECT action FROM image_audits").action, "unreviewed"); } finally { g.restore(); }
});

// Constats du troisième audit.
test("panne générale : aucun article sain ne quitte la file, aucune image payée pour rien", async () => {
  const run = async (options: any, script: any, hours: number) => {
    const t = setup(options); await ensureIllustrationSchema(t.db);
    for (let id = 1; id <= 9; id++) { addArticle(t.sqlite, id, photo(id)); t.sqlite.exec(`INSERT INTO image_audits (article_id, image_url, verdict, reasons, action) VALUES (${id}, 'https://media.example/media/${id}.webp', '{}', 'UNRELATED', 'repair')`); }
    const g = geminiFetch(script);
    try { for (let h = 0; h < hours; h++) for (const id of await nextRepairs(t.db)) await repairArticle(t.env, id); } finally { g.restore(); }
    return { left: t.one("SELECT COUNT(*) AS n FROM image_audits WHERE action = 'repair'").n, images: g.calls.image.length };
  };
  assert.deepEqual(await run({ env: { WORKERS_AI_DAILY_NEURONS: "1" } }, {}, 12), { left: 9, images: 0 });
  assert.equal((await run({}, { image: () => new Response("{}", { status: 503 }) }, 24)).left, 9);
  // Clé refusée ou modèle introuvable : réglage à corriger, aucun article n'est condamné.
  const badKey = () => new Response(JSON.stringify({ error: { message: "API key not valid" } }), { status: 400 });
  assert.equal((await run({}, { brief: [badKey()], image: badKey }, 72)).left, 9);
  for (const code of [403, 404]) assert.equal((await run({}, { image: () => new Response("{}", { status: code }) }, 72)).left, 9, String(code));
});

test("verrou posé depuis l'administration : respecté partout, même en recherche forcée", async () => {
  const t = setup(); addArticle(t.sqlite, 1, photo(1)); file(t, 1);
  assert.equal((await illustrationAdmin.act(t.env, "lock", { articleId: 1 }, async () => undefined)).status, 200);
  assert.equal((await illustrationAdmin.act(t.env, "lock", { articleId: 99 }, async () => undefined)).status, 404);
  const g = geminiFetch({});
  try {
    assert.equal((await resolveAndPersistArticleImage(t.env, { ...t.one("SELECT * FROM article_drafts"), id: "1" }, "article_drafts", { forceSearch: true })).status, "locked");
    assert.deepEqual({ ...t.one("SELECT status, image_url FROM article_drafts") }, { status: "published", image_url: "https://media.example/media/1.webp" });
    assert.equal((await illustrationAdmin.act(t.env, "regenerate", { articleId: 1 }, async () => undefined)).status, 409);
    await illustrationAdmin.act(t.env, "unlock", { articleId: 1 }, async () => undefined);
    assert.equal((await illustrationAdmin.act(t.env, "regenerate", { articleId: 1 }, async () => undefined)).status, 202);
    // Deux générations de suite : la photo d'origine reste récupérable.
    assert.equal(await repairArticle(t.env, 1), "replaced");
    await illustrationAdmin.act(t.env, "regenerate", { articleId: 1 }, async () => undefined);
    assert.equal(await repairArticle(t.env, 1), "replaced");
    // Verrou posé puis levé sur une illustration à refaire : la demande n'est pas perdue.
    await illustrationAdmin.act(t.env, "regenerate", { articleId: 1 }, async () => undefined);
    for (const action of ["lock", "unlock"]) await illustrationAdmin.act(t.env, action, { articleId: 1 }, async () => undefined);
    assert.equal(t.one("SELECT action FROM image_audits").action, "repair");
    await rollbackArticle(t.db, 1);
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, "https://media.example/media/1.webp");
  } finally { g.restore(); }
});

const flux = (fail = false) => {
  const calls: Array<{ model: string; input: any }> = []; const review = secondAi();
  return { calls, async run(model: string, input: any) { calls.push({ model, input }); if (!model.includes("flux")) return review.run(); if (fail) throw new Error("flux down"); return { image: btoa("\xff\xd8flux") }; } };
};
const fluxCalls = (ai: ReturnType<typeof flux>) => ai.calls.filter((call) => call.model.includes("flux"));

test("Cloudflare : premier essai, mêmes contrôles, provenance et dépense exactes ; Gemini ensuite", async () => {
  const ai = flux(); const t = setup({ ai, env: { CLOUDFLARE_ILLUSTRATIONS: "on" } }); addArticle(t.sqlite, 1);
  const g = geminiFetch({ verdicts: [{ ...GOOD, unrelated: true }, GOOD] });
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted");
    assert.equal(fluxCalls(ai).length, 1); assert.equal(g.calls.image.length, 1);
    const sent = fluxCalls(ai)[0].input.multipart; assert.match(sent.contentType, /^multipart\/form-data; boundary=/);
    const form = await new Response(sent.body, { headers: { "content-type": sent.contentType } }).formData();
    assert.equal(form.get("width"), "1920"); assert.match(String(form.get("prompt")), /no letters/);
    const rows = t.many("SELECT * FROM image_generations ORDER BY attempt");
    assert.deepEqual(rows.map((row) => [row.model, row.status]), [["@cf/black-forest-labs/flux-2-klein-9b", "rejected"], ["gemini-nano-banana-3", "accepted"]]);
    assert.ok(t.one("SELECT spent_usd AS n FROM image_generation_budget").n >= 0.085);
  } finally { g.restore(); }
});

test("Cloudflare accepté : la fiche nomme le vrai modèle, jamais Google", async () => {
  const t = setup({ ai: flux(), env: { CLOUDFLARE_ILLUSTRATIONS: "on" } }); addArticle(t.sqlite, 1); const g = geminiFetch({});
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted");
    assert.equal(g.calls.image.length, 0);
    const notice = t.one("SELECT copyright_notice AS n FROM media_assets").n; assert.match(notice, /FLUX\.2 Klein/); assert.doesNotMatch(notice, /Google/);
    assert.equal(t.one("SELECT image_credit AS n FROM article_drafts").n, AI_MENTION);
  } finally { g.restore(); }
});

test("Cloudflare en panne : Gemini prend le relais, rien n'est facturé ni compté en trop", async () => {
  const t = setup({ ai: flux(true), env: { CLOUDFLARE_ILLUSTRATIONS: "on" } }); addArticle(t.sqlite, 1); const g = geminiFetch({});
  try {
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted");
    assert.equal(g.calls.image.length, 1); assert.equal(t.one("SELECT COUNT(*) AS n FROM image_generations").n, 1);
  } finally { g.restore(); }
});

test("20 % d'images IA au plus : une pour quatre vraies photos, visuels génériques et veille exclus", async () => {
  const t = setup({ env: { AI_IMAGE_DAILY_SHARE: "0.2" } }); addArticle(t.sqlite, 1); addArticle(t.sqlite, 2); const g = geminiFetch({});
  const now = new Date().toISOString();
  const photo = (id: number, fields = {}) => addArticle(t.sqlite, id, { status: "published", published_at: now, image_url: `u${id}`, image_kind: "wikimedia", ...fields });
  try {
    for (const id of [10, 11, 12]) photo(id);
    photo(20, { image_kind: "editorial" }); photo(21, { published_at: "2020-01-01 00:00:00" });
    assert.deepEqual(await illustrateArticle(t.env, "article_drafts", 1, []), { status: "unavailable", reason: "AI_SHARE_REACHED" });
    assert.equal(g.calls.image.length, 0);
    assert.equal(t.one("SELECT COUNT(*) AS n FROM image_briefs").n, 1, "les faits restent vérifiés : l'article peut paraître");
    photo(13);
    assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted");
    const second = await illustrateArticle(t.env, "article_drafts", 2, []);
    assert.equal(second.status === "unavailable" && second.reason, "AI_SHARE_REACHED");
  } finally { g.restore(); }
});

test("part IA atteinte : photo trompeuse retirée et article gardé dans la file, sans essai perdu", async () => {
  const t = setup({ env: { AI_IMAGE_DAILY_SHARE: "0.2" } }); const g = geminiFetch({});
  addArticle(t.sqlite, 1, { status: "published", published_at: "2020-01-01", image_url: "https://x/1.jpg", image_kind: "wikimedia" });
  await ensureIllustrationSchema(t.db); t.sqlite.exec("INSERT INTO image_audits (article_id, image_url, verdict, reasons, action, attempts) VALUES (1, 'https://x/1.jpg', '{}', 'UNRELATED', 'repair', 0)");
  try {
    assert.equal(await repairArticle(t.env, 1), "generic");
    const audit = t.one("SELECT * FROM image_audits"); assert.equal(audit.action, "repair"); assert.equal(audit.attempts, 0); assert.ok(audit.next_at && audit.previous_json);
    assert.equal(g.calls.image.length, 0);
  } finally { g.restore(); }
});

test("3 images IA par jour au plus, même sans vraie photo", async () => {
  const t = setup({ env: { AI_IMAGE_DAILY_SHARE: "0.2", AI_IMAGE_DAILY_MAX: "3" } }); const g = geminiFetch({});
  try {
    for (const id of [1, 2, 3]) { addArticle(t.sqlite, id); assert.equal((await illustrateArticle(t.env, "article_drafts", id, [])).status, "accepted"); }
    addArticle(t.sqlite, 4); const fourth = await illustrateArticle(t.env, "article_drafts", 4, []);
    assert.equal(fourth.status === "unavailable" && fourth.reason, "AI_SHARE_REACHED"); assert.equal(g.calls.image.length, 3);
  } finally { g.restore(); }
});

test("contrôleur saturé (503) ou muet : le modèle Gemini suivant contrôle l'image ; les images gardent leur modèle", async () => {
  for (const kind of ["503", "délai"]) {
    const t = setup(); addArticle(t.sqlite, 1); const g = geminiFetch({}); const inner = globalThis.fetch; const asked: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const model = String(input).match(/models\/([^:]+)/)?.[1] ?? ""; asked.push(model);
      if (model === "gemini-3.8-flash") { if (kind === "délai") throw new Error("TimeoutError"); return new Response("{}", { status: 503 }); }
      return inner(input, init);
    }) as typeof fetch;
    try {
      const result = await illustrateArticle(t.env, "article_drafts", 1, []);
      assert.equal(result.status, "accepted", `${kind} ${JSON.stringify(result)}`);
      assert.ok(asked.includes("gemini-3.7-flash"));
      assert.equal(new Set(asked.filter((model) => /image|banana/.test(model))).size, 1, "aucune image plus chère");
      assert.equal(t.one("SELECT value FROM image_engine_state WHERE key = 'breaker'")?.value?.includes('"open"') ?? false, false, "un modèle saturé ne met pas tout en pause");
    } finally { globalThis.fetch = inner; g.restore(); }
  }
});

test("sujet sensible : une veillée non confirmée n'est ni demandée ni publiée, même notée 100 par les deux contrôleurs", async () => {
  const VIGIL = { ...BRIEF, sensitive: true, places: ["Santos"], unverified_claims: ["The club organized a vigil."], visual_subject: "A vigil in memory of a young football player in Santos, Brazil.", photo_prompt: "A large crowd of mourners holding candles on the beach.", must_show: ["Candles", "Flowers", "Mourners in a public square"] };
  const t = setup({ ai: secondAi({ observed: "Candles and flowers on pavement, people holding candles at dusk.", related: true, misleading: false, lettering: false, reason: "ok" }) }); addArticle(t.sqlite, 1);
  const g = geminiFetch({ brief: [VIGIL], verdicts: [{ ...GOOD, observed: "Candles, with a crowd of people gathered at dusk.", defects: [] }] });
  try {
    const result = await illustrateArticle(t.env, "article_drafts", 1, []);
    assert.equal(result.status, "exhausted");
    assert.equal(t.one("SELECT image_url FROM article_drafts").image_url, null);
    assert.equal(t.one("SELECT COUNT(*) n FROM image_generations WHERE reject_reason = 'INVENTED_PUBLIC_SCENE'").n, 3);
    const prompt = String(t.one("SELECT prompt FROM image_generations ORDER BY attempt LIMIT 1").prompt);
    assert.match(prompt, /nobody in the picture: Candles, Flowers/);
    assert.doesNotMatch(prompt.split("VISUAL SUBJECT:")[1].split("MUST NOT APPEAR")[0], /mourners|crowd|vigil/i);
    assert.match(JSON.stringify(g.calls.text.at(-1).body.contents), /organized a vigil/, "le contrôleur connaît les points non confirmés");
  } finally { g.restore(); }
});

test("sujet non sensible : une foule reste permise ; sujet sensible sans foule : inchangé", async () => {
  for (const [brief, observed] of [[BRIEF, "A crowd at a village fair."], [{ ...BRIEF, sensitive: true }, "A mayor's sash on a desk."]] as const) {
    const t = setup(); addArticle(t.sqlite, 1); const g = geminiFetch({ brief: [brief], verdicts: [{ ...GOOD, observed }] });
    try { assert.equal((await illustrateArticle(t.env, "article_drafts", 1, [])).status, "accepted"); } finally { g.restore(); }
  }
});
