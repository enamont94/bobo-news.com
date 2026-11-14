// Test de bout en bout du worker dans Miniflare : base D1, stockage R2 et
// file locaux. Aucun appel réseau réel : tout fetch sortant est intercepté
// (relecteur, Wikimedia, Openverse, Resend). Aucune publication en production.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { Miniflare } from "miniflare";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ADMIN = "test-admin-secret";
const auth = { authorization: `Bearer ${ADMIN}` };

const outbound = { resendFail: true, resendCalls: 0, reviewCalls: 0, external: [] };

async function outboundService(request) {
  const url = new URL(request.url);
  if (url.hostname === "api.resend.com") {
    outbound.resendCalls++;
    return outbound.resendFail ? new Response("down", { status: 500 }) : Response.json({ id: "email_1" });
  }
  if (url.hostname === "openrouter.ai") {
    outbound.reviewCalls++;
    const verdict = { verdict: "approve", score: 92, temporal_ok: true, factual_ok: true, category_ok: true, issues: [] };
    return Response.json({ model: "test/review", choices: [{ message: { content: JSON.stringify(verdict) } }], usage: { total_tokens: 10 } });
  }
  // Recherche de photos libres : aucun résultat, pour forcer le visuel de secours.
  if (url.hostname.endsWith("wikipedia.org") || url.hostname.endsWith("wikimedia.org")) return Response.json({ query: { pages: {}, search: [] } });
  if (url.hostname === "api.openverse.org") return Response.json({ results: [] });
  // Page source sans licence : sa photo ne doit pas être reprise.
  if (url.hostname === "a.example") { outbound.sourcePages = (outbound.sourcePages ?? 0) + 1; return new Response('<html><head><meta property="og:image" content="https://a.example/photo.jpg"></head><body>Tous droits réservés</body></html>', { headers: { "content-type": "text/html" } }); }
  outbound.external.push(url.hostname);
  return new Response("blocked in tests", { status: 404 });
}

const body = (n) => Array.from({ length: n }, (_, i) => `Paragraphe ${i + 1}. La mairie a présenté lundi le calendrier des travaux du tramway, avec trois phases et un budget voté en conseil municipal.`).join("\n\n");

let mf;
let db;

test.before(async () => {
  const outdir = join(root, ".test-build");
  mkdirSync(outdir, { recursive: true });
  await build({ entryPoints: [join(root, "src/index.ts")], bundle: true, format: "esm", platform: "neutral", target: "es2022", outfile: join(outdir, "worker.js"), conditions: ["workerd", "worker", "browser"], mainFields: ["module", "main"], logLevel: "error" });
  mf = new Miniflare({
    modules: true,
    scriptPath: join(outdir, "worker.js"),
    modulesRoot: outdir,
    compatibilityDate: "2026-07-03",
    compatibilityFlags: ["nodejs_compat"],
    d1Databases: { DB: "test-db" },
    r2Buckets: ["MEDIA_BUCKET"],
    queueProducers: { NEWS_QUEUE: "test-queue" },
    images: { binding: "IMAGES" },
    bindings: { ADMIN_SECRET: ADMIN, OPENROUTER_API_KEY: "test-key", MEDIA_PUBLIC_URL: "https://bobonews-automation.nessimrami123.workers.dev/media", PUBLIC_SITE_URL: "http://localhost", RESEND_API_KEY: "test-resend", ALERT_EMAIL_TO: "redaction@example.test", ALERT_EMAIL_ESCALATION: "direction@example.test" },
    outboundService,
  });
  db = await mf.getD1Database("DB");
  for (const file of readdirSync(join(root, "migrations")).filter((name) => name.endsWith(".sql")).sort()) {
    const sql = readFileSync(join(root, "migrations", file), "utf8").replace(/--.*$/gm, "");
    for (const statement of sql.split(/;\s*(?:\n|$)/).map((part) => part.trim()).filter(Boolean)) {
      try { await db.prepare(statement).run(); } catch (error) { if (!/duplicate column|already exists/i.test(String(error))) throw new Error(`${file}: ${error}`); }
    }
  }
  // Initialise les schémas paresseux (colonnes ajoutées à l'exécution).
  await mf.dispatchFetch("http://localhost/articles/admin/stats", { headers: auth });
});

test.after(async () => { await mf?.dispose(); });

async function seedBacklog(count) {
  const now = new Date().toISOString().replace("T", " ").slice(0, 19);
  // Table absente des migrations du dépôt (créée à la main en production).
  await db.prepare("CREATE TABLE IF NOT EXISTS sources (id INTEGER PRIMARY KEY, name TEXT, url TEXT, category TEXT, active INTEGER DEFAULT 1)").run();
  await db.prepare("INSERT INTO sources (id, name, url, category, active) VALUES (1, 'Source A', 'https://a.example/rss', 'france', 1), (2, 'Source B', 'https://b.example/rss', 'france', 1)").run().catch(() => undefined);
  for (let i = 1; i <= count; i++) {
    await db.prepare("INSERT INTO raw_items (id, source_id, title, url, description, published_at, created_at) VALUES (?, 1, ?, ?, ?, ?, ?)").bind(i, `Tramway de Nantes : calendrier ${i}`, `https://a.example/${i}`, "La mairie a présenté lundi le calendrier des travaux du tramway en trois phases, avec un budget voté en conseil municipal.", now, now).run();
    await db.prepare("INSERT INTO clusters (id, main_title, category, created_at) VALUES (?, ?, 'france', ?)").bind(i, `Sujet ${i}`, now).run();
    await db.prepare("INSERT INTO cluster_items (cluster_id, raw_item_id) VALUES (?, ?)").bind(i, i).run();
    await db.prepare("INSERT INTO article_drafts (id, cluster_id, title, slug, excerpt, content, category, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'france', 'draft', ?)")
      .bind(i, i, `Nantes : les travaux du tramway ${["nord", "sud", "est", "ouest"][i % 4]} phase ${i} détaillés`, `tramway-${i}`, "Le calendrier des travaux est connu.", body(60), now).run();
  }
}

test("backlog bloqué : l'entonnoir montre la cause exacte, sans refus", async () => {
  await seedBacklog(34);
  const response = await mf.dispatchFetch("http://localhost/admin/pipeline/funnel", { headers: auth });
  const data = await response.json();
  assert.equal(response.status, 200, JSON.stringify(data));
  if (data.business.drafts !== 34) console.log("DEBUG funnel", JSON.stringify(data.business));
  assert.equal(data.business.drafts, 34);
  assert.equal(data.business.published, 0);
  assert.equal(data.business.rejected, 0);
  assert.equal(data.business.blockers[0].code, "MISSING_IMAGE");
  assert.equal(data.business.blockers[0].count, 34);
});

test("le créneau de publication enregistre la cause sur chaque brouillon bloqué", async () => {
  const response = await mf.dispatchFetch("http://localhost/admin/editorial/publish-conformant", { method: "POST", headers: auth });
  const data = await response.json();
  assert.equal(data.published, 0, JSON.stringify(data));
  const row = await db.prepare("SELECT COUNT(*) AS n FROM article_drafts WHERE publication_blocked_reason = 'MISSING_IMAGE'").first();
  assert.ok(row.n > 0, "la raison du blocage doit être enregistrée");
});

test("échec de notification : incident journalisé, essais bornés, puis envoi quand Resend revient", async () => {
  outbound.resendFail = true;
  const first = await (await mf.dispatchFetch("http://localhost/admin/supervisor/run", { method: "POST", headers: auth })).json();
  assert.ok(first.report.detected.some((item) => item.key === "PIPELINE_STOPPED"), JSON.stringify(first.report));
  assert.ok(first.report.failed.length > 0);
  const status = await (await mf.dispatchFetch("http://localhost/admin/supervisor", { headers: auth })).json();
  assert.ok(status.incidents.some((row) => row.key === "NOTIFICATION_FAILED" && row.status === "open"));
  assert.ok(status.log.some((row) => row.event === "notify_failed"));

  outbound.resendFail = false;
  const before = outbound.resendCalls;
  const second = await (await mf.dispatchFetch("http://localhost/admin/supervisor/run", { method: "POST", headers: auth })).json();
  assert.ok(second.report.notified.includes("PIPELINE_STOPPED"), JSON.stringify(second.report));
  assert.ok(outbound.resendCalls > before);

  // Déduplication : un troisième passage ne renvoie pas d'e-mail (délai de 6 h).
  const sent = outbound.resendCalls;
  const third = await (await mf.dispatchFetch("http://localhost/admin/supervisor/run", { method: "POST", headers: auth })).json();
  assert.equal(third.report.notified.length, 0, JSON.stringify(third.report));
  assert.equal(outbound.resendCalls, sent);
});

test("panne RSS : aucun nouveau sujet depuis 6 h déclenche une alerte critique", async () => {
  await db.prepare("UPDATE raw_items SET created_at = datetime('now', '-8 hours')").run();
  const run = await (await mf.dispatchFetch("http://localhost/admin/supervisor/run", { method: "POST", headers: auth })).json();
  assert.ok(run.report.detected.some((item) => item.key === "RSS_DOWN" && item.severity === "critical"), JSON.stringify(run.report));
  const health = await mf.dispatchFetch("http://localhost/health/supervisor");
  assert.equal(health.status, 503);
  await db.prepare("UPDATE raw_items SET created_at = datetime('now')").run();
});

test("absence d'image : visuel éditorial neutre créé dans la médiathèque, puis publication réelle après relecture", async () => {
  const resolved = await (await mf.dispatchFetch("http://localhost/articles/1/image/resolve?draft=1", { method: "POST", headers: auth })).json();
  if (resolved.status !== "editorial-visual") console.log("DEBUG resolve", JSON.stringify(resolved), JSON.stringify(await db.prepare("SELECT image_strategy_trace, image_search_status FROM article_drafts WHERE id = 1").first().catch((e) => String(e))));
  assert.equal(resolved.status, "editorial-visual", JSON.stringify(resolved));
  const draft = await db.prepare("SELECT image_url, image_kind, image_strategy, featured_image_media_id FROM article_drafts WHERE id = 1").first();
  assert.equal(draft.image_kind, "editorial");
  const media = await db.prepare("SELECT original_provider, rights_status, mime_type, width, height, copyright_notice FROM media_assets WHERE id = ?").bind(draft.featured_image_media_id).first();
  assert.equal(media.original_provider, "bobo-editorial");
  assert.ok(outbound.sourcePages > 0, "la page source doit avoir été consultée avant le visuel de secours");
  assert.equal(media.rights_status, "authorized");
  assert.equal(media.mime_type, "image/svg+xml");
  const bucket = await mf.getR2Bucket("MEDIA_BUCKET");
  const key = draft.image_url.replace("https://bobonews-automation.nessimrami123.workers.dev/media/", "");
  const object = await bucket.get(key);
  assert.match(await object.text(), /<svg/);

  const reviewsBefore = outbound.reviewCalls;
  const published = await (await mf.dispatchFetch("http://localhost/admin/editorial/publish-conformant", { method: "POST", headers: auth })).json();
  if (published.published !== 1) console.log("DEBUG publish", JSON.stringify(published).slice(0, 900), JSON.stringify(await db.prepare("SELECT status, image_strategy, image_url, publication_blocked_reason, LENGTH(content) AS len FROM article_drafts WHERE id = 1").first()));
  assert.equal(published.published, 1);
  assert.ok(outbound.reviewCalls > reviewsBefore, "la relecture doit avoir été appelée");
  const row = await db.prepare("SELECT status, published_at FROM article_drafts WHERE id = 1").first();
  assert.equal(row.status, "published");
  const pub = await (await mf.dispatchFetch("http://localhost/articles/published")).json();
  const list = Array.isArray(pub) ? pub : pub.articles ?? pub.data ?? [];
  assert.ok(list.some((article) => String(article.slug) === "tramway-1"), "l'article doit apparaître dans la liste publique");
});

test("remplacement du visuel : sans meilleure photo, l'article publié garde son visuel et reste valide", async () => {
  const result = await (await mf.dispatchFetch("http://localhost/articles/1/image/resolve?draft=1&force=1", { method: "POST", headers: auth })).json();
  assert.equal(result.status, "kept", JSON.stringify(result));
  const row = await db.prepare("SELECT status, image_kind, image_strategy, image_url FROM article_drafts WHERE id = 1").first();
  assert.equal(row.status, "published");
  assert.equal(row.image_kind, "editorial");
  assert.equal(row.image_strategy, "v4");
  assert.match(row.image_url, /editorial-[0-9a-f]{16}\.svg$/);
});

test("sujet sensible : bloqué sans validation humaine, publiable après validation", async () => {
  await db.prepare("UPDATE article_drafts SET title = 'Procès des agresseurs : le verdict attendu à Nantes' WHERE id = 2").run();
  await mf.dispatchFetch("http://localhost/articles/2/image/resolve?draft=1", { method: "POST", headers: auth });
  await mf.dispatchFetch("http://localhost/admin/editorial/publish-conformant", { method: "POST", headers: auth });
  const blocked = await db.prepare("SELECT status, publication_blocked_reason FROM article_drafts WHERE id = 2").first();
  assert.equal(blocked.status, "draft");
  assert.equal(blocked.publication_blocked_reason, "SENSITIVE_REQUIRES_HUMAN");
  const approve = await mf.dispatchFetch("http://localhost/admin/drafts/2/approve-sensitive", { method: "POST", headers: auth });
  assert.equal(approve.status, 200);
});

test("doublon : un brouillon identique à un article publié est bloqué", async () => {
  const title = (await db.prepare("SELECT title FROM article_drafts WHERE id = 1").first()).title;
  await db.prepare("UPDATE article_drafts SET title = ? WHERE id = 3").bind(`${title} à Nantes`).run();
  await mf.dispatchFetch("http://localhost/articles/3/image/resolve?draft=1", { method: "POST", headers: auth });
  await mf.dispatchFetch("http://localhost/admin/editorial/publish-conformant", { method: "POST", headers: auth });
  const row = await db.prepare("SELECT status, publication_blocked_reason FROM article_drafts WHERE id = 3").first();
  assert.equal(row.status, "draft");
  assert.equal(row.publication_blocked_reason, "DUPLICATE_RECENT");
});

test("conférence de rédaction : plan du jour sans appel externe", async () => {
  const plan = await (await mf.dispatchFetch("http://localhost/admin/editorial/conference", { headers: auth })).json();
  assert.equal(plan.ok, true, JSON.stringify(plan).slice(0, 300));
  assert.ok(plan.subjects.length > 0);
  assert.ok(plan.subjects.every((subject) => subject.format && subject.sourcing));
});

test("aucun appel réseau non prévu", () => {
  assert.deepEqual([...new Set(outbound.external)], []);
});
