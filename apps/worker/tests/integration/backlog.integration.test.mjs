// Publication par lot dans Miniflare, à travers la vraie file. Gemini, le second
// contrôle et le relecteur sont factices ; tout autre appel sortant est bloqué.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { Miniflare } from "miniflare";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const auth = { authorization: "Bearer test-admin-secret", "content-type": "application/json" };
const calls = { image: 0 };
const reply = (part) => Response.json({ candidates: [{ content: { parts: [part] } }] });

async function outboundService(request) {
  if (new URL(request.url).hostname !== "generativelanguage.googleapis.com") return new Response("blocked in tests", { status: 404 });
  const body = await request.json(); const text = JSON.stringify(body);
  if (body.generationConfig.responseModalities) {
    calls.image++;
    const bytes = await sharp({ create: { width: 2752, height: 1536, channels: 3, background: { r: calls.image * 9, g: 90, b: 120 } } }).png().toBuffer();
    return reply({ inlineData: { mimeType: "image/png", data: bytes.toString("base64") } });
  }
  if (body.contents[0].parts.some((part) => part.inlineData)) return reply({ text: JSON.stringify({ observed: "d", relevance: 30, context: 24, visual: 14, honesty: 20, identity: 10, unrelated: false, misleading_event: false, wrong_context: false, real_person: false, text_or_watermark: false, logo: false, graphic_content: false, issues: [] }) });
  if (text.includes("CANDIDATE:")) return reply({ text: JSON.stringify({ same_event: /CANDIDATE: Le PSG/.test(body.contents[0].parts[0].text) && /club parisien/.test(text), match: 1, outdated: /CANDIDATE: Programme TV/.test(text) }) });
  const unverified = text.includes("NONCONFIRME");
  return reply({ text: JSON.stringify({ fact_status: unverified ? "unverified" : "verified", verified_facts: unverified ? [] : ["a fact here"], unverified_claims: ["c"], people: [], places: [], organizations: [], events: [], themes: [], visual_subject: "A French town hall desk with a sober folder.", must_show: [], must_avoid: [], sensitive: text.includes("GRAVE"), treatment: "conceptual" }) });
}
const AI = `export default function () { return { async run(model, input) { const text = JSON.stringify(input);
  if (text.includes("temporal_ok")) { const bad = text.includes("REFUSER"); return { response: JSON.stringify({ verdict: bad ? "reject" : "approve", score: bad ? 20 : 92, temporal_ok: !bad, factual_ok: !bad, category_ok: true, issues: bad ? [{ type: "temporal", severity: "blocking", detail: "x" }] : [], summary: "s" }) }; }
  return { response: JSON.stringify({ observed: "desk", related: true, misleading: false, lettering: false, reason: "ok" }) }; } }; }`;

let mf; let db;
test.before(async () => {
  const outdir = join(root, ".test-build", "backlog"); mkdirSync(outdir, { recursive: true });
  await build({ entryPoints: [join(root, "src/index.ts")], bundle: true, format: "esm", platform: "neutral", target: "es2022", outfile: join(outdir, "worker.js"), conditions: ["workerd", "worker", "browser"], mainFields: ["module", "main"], logLevel: "error" });
  mf = new Miniflare({ workers: [{
    name: "main", modules: true, scriptPath: join(outdir, "worker.js"), modulesRoot: outdir, compatibilityDate: "2026-07-03", compatibilityFlags: ["nodejs_compat"],
    d1Databases: { DB: "test-db" }, r2Buckets: ["MEDIA_BUCKET"], queueProducers: { NEWS_QUEUE: "test-queue" }, queueConsumers: { "test-queue": { maxBatchSize: 1, maxBatchTimeout: 0 } },
    images: { binding: "IMAGES" }, wrappedBindings: { AI: { scriptName: "ai" } }, outboundService,
    bindings: { ADMIN_SECRET: "test-admin-secret", GEMINI_API_KEY: "k", MEDIA_PUBLIC_URL: "https://bobonews-automation.nessimrami123.workers.dev/media", PUBLIC_SITE_URL: "http://localhost" },
  }, { name: "ai", modules: true, script: AI }] });
  db = await mf.getD1Database("DB");
  for (const file of readdirSync(join(root, "migrations")).filter((name) => name.endsWith(".sql")).sort()) {
    const sql = readFileSync(join(root, "migrations", file), "utf8").replace(/--.*$/gm, "");
    for (const statement of sql.split(/;\s*(?:\n|$)/).map((part) => part.trim()).filter(Boolean)) {
      try { await db.prepare(statement).run(); } catch (error) { if (!/duplicate column|already exists/i.test(String(error))) throw new Error(`${file}: ${error}`); }
    }
  }
  await db.prepare("CREATE TABLE IF NOT EXISTS sources (id INTEGER PRIMARY KEY, name TEXT, url TEXT, category TEXT, active INTEGER DEFAULT 1)").run();
  await mf.dispatchFetch("http://localhost/articles/admin/stats", { headers: auth });
});
test.after(async () => { await mf?.dispose(); });

test("lot complet à travers la file : seuls les articles sûrs, uniques et sourcés sont publiés", async () => {
  const day = (n) => new Date(Date.now() - n * 86_400_000); const sql = (date) => date.toISOString().slice(0, 19).replace("T", " ");
  await db.prepare("INSERT INTO sources (id, name, url, category, active) VALUES (1, 'Source A', 'https://a.example', 'france', 0), (2, '', 'https://b.example', 'france', 0)").run();
  const rows = [
    ["Rennes inaugure une ligne de tramway vers le campus", { age: 3, expected: "DUPLICATE_RECENT" }],
    ["Le PSG s'impose à Marseille deux à un", { published: day(2).toUTCString(), expected: "DUPLICATE_RECENT" }],
    ["Ligue 1 : Marseille battu par le club parisien au Vélodrome", { published: day(2).toISOString(), expected: "published" }],
    ["Une fillette tuée dans une collision à Lyon", { expected: "SENSITIVE_REQUIRES_HUMAN" }],
    ["GRAVE rebondissement au village de Saint-Malo", { expected: "SENSITIVE_REQUIRES_HUMAN" }],
    ["NONCONFIRME une usine quitterait le Havre", { expected: "FACT_CHECK_REQUIRED" }],
    ["Bordeaux restaure son vieux pont de pierre", { published: sql(day(20)), expected: "SOURCE_DATE_OR_NAME" }],
    ["Nantes prépare son festival du livre", { published: sql(day(-30)), expected: "SOURCE_DATE_OR_NAME" }],
    ["Strasbourg ouvre une piscine REFUSER", { expected: "review_rejected" }],
    ["Brest accueille une régate internationale", { source: 2, expected: "SOURCE_DATE_OR_NAME" }],
    ["Dijon teste des bus à hydrogène", { published: null, expected: "SOURCE_DATE_OR_NAME" }],
    ["Rennes inaugure sa ligne de tramway vers le campus", { age: 1, expected: "published" }],
    ["Metz rénove sa gare historique", { age: 9, expected: "draft" }],
    ["Programme TV du réveillon à ne pas manquer", { expected: "OUTDATED" }],
    ["Tours crée une forêt urbaine", { status: "archived", expected: "archived" }],
  ];
  const content = Array.from({ length: 60 }, (_, i) => `Paragraphe ${i + 1}. La mairie a présenté lundi le calendrier des travaux, avec trois phases et un budget voté en conseil municipal.`).join("\n\n");
  for (const [index, [title, row]] of rows.entries()) {
    const id = index + 1; const created = sql(day(row.age ?? 2));
    await db.prepare("INSERT INTO raw_items (id, source_id, title, url, description, published_at, created_at) VALUES (?, ?, ?, ?, 'Une description suffisamment longue du sujet traité.', ?, ?)").bind(id, row.source ?? 1, title, `https://a.example/${id}`, row.published === undefined ? created : row.published, created).run();
    await db.prepare("INSERT INTO clusters (id, main_title, category, created_at) VALUES (?, ?, 'france', ?)").bind(id, title, created).run();
    await db.prepare("INSERT INTO cluster_items (cluster_id, raw_item_id) VALUES (?, ?)").bind(id, id).run();
    await db.prepare("INSERT INTO article_drafts (id, cluster_id, title, slug, excerpt, content, category, status, created_at) VALUES (?, ?, ?, ?, 'Chapo.', ?, 'france', ?, ?)").bind(id, id, title, `s-${id}`, content, row.status ?? "draft", created).run();
  }
  assert.equal((await mf.dispatchFetch("http://localhost/admin/editorial/backlog/start", { method: "POST", body: "{}" })).status, 401);
  const launch = await mf.dispatchFetch("http://localhost/admin/editorial/backlog/start", { method: "POST", headers: auth, body: JSON.stringify({ days: 7, limit: 500, budgetUsd: 30 }) });
  assert.equal(launch.status, 202, await launch.text());
  let state; const started = Date.now();
  do { await new Promise((resolve) => setTimeout(resolve, 300)); state = (await (await mf.dispatchFetch("http://localhost/admin/editorial/backlog", { headers: auth })).json()).backlog; } while (state.status === "running" && !state.note && Date.now() - started < 45_000);
  assert.equal(state.status, "done", JSON.stringify(state));
  for (const [index, [title, row]] of rows.entries()) {
    const saved = await db.prepare("SELECT status, publication_blocked_reason AS reason, image_kind AS kind, publication_batch AS batch FROM article_drafts WHERE id = ?").bind(index + 1).first();
    assert.ok([saved.status, saved.reason].includes(row.expected), `${title}: ${JSON.stringify(saved)}`);
    assert.equal(saved.status === "published", row.expected === "published", title);
    if (saved.status === "published") assert.deepEqual([saved.kind, saved.reason, saved.batch], ["generated", null, state.id]);
  }
  assert.equal(calls.image, 2, "aucune image payée pour un article refusé");
  const spend = await db.prepare("SELECT SUM(spent_usd) AS total, SUM(batch_usd) AS batch FROM image_generation_budget").first();
  assert.ok(spend.batch > 0.1 && Math.abs(spend.total - spend.batch) < 1e-9);
});
