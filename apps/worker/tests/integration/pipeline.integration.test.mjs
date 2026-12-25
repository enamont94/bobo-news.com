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
  if (url.pathname==="/rss" && ["a.example","b.example"].includes(url.hostname)) {
    const fresh=new Date(Date.now()-60000).toUTCString();
    const old=new Date(Date.now()-48*3600000).toUTCString();
    return new Response(`<rss version="2.0"><channel>
      <item><title>Le théâtre municipal de Rennes annonce sa programmation estivale</title><link>https://${url.hostname}/theatre</link><pubDate>${fresh}</pubDate></item>
      <item><title>Ancien programme</title><link>https://${url.hostname}/ancien</link><pubDate>${old}</pubDate></item>
    </channel></rss>`,{headers:{"content-type":"application/rss+xml"}});
  }
  if (url.hostname === "api.resend.com") {
    outbound.resendCalls++;
    return outbound.resendFail ? new Response("down", { status: 500 }) : Response.json({ id: "email_1" });
  }
  if (url.hostname === "openrouter.ai") {
    if (outbound.aiDown) { outbound.failedReviews++; return new Response("down",{status:503}); }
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
  assert.ok(!data.business.queryError, data.business.queryError);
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

// Fixtures Miniflare seulement. Les droits, dimensions et crédit sont lus en D1 par le Worker.
async function licensedPhoto(id) {
  const url = "https://bobonews-automation.nessimrami123.workers.dev/media/licensed-"+id+".webp";
  await db.prepare(`INSERT INTO media_assets(id,storage_provider,storage_key_article,public_url_article,mime_type,extension,width,height,sha256_hash,alt_text,copyright_notice,rights_status,validation_status,status)
    VALUES (?, 'r2', ?, ?, 'image/webp','webp',1600,900,?,'Tramway','Agence test CC BY','authorized','validated','active')`).bind("test-"+id,"image-"+id,url,"hash-"+id).run();
  await db.prepare("UPDATE article_drafts SET image_url=?,image_kind='wikimedia',image_alt='Tramway',image_credit='Agence test CC BY',image_strategy='v4',featured_image_media_id=? WHERE id=?").bind(url,"test-"+id,id).run();
}

test("un visuel de substitution ne peut pas être publié, une photo vérifiée exige la relecture", async () => {
  await db.prepare("UPDATE article_drafts SET image_kind='editorial',image_url='/media/articles/test/editorial-1234567890abcdef.svg' WHERE id=1").run();
  const submit=()=>mf.dispatchFetch("http://localhost/admin/editorial/publish-conformant",{method:"POST",headers:auth});
  assert.equal((await (await submit()).json()).published,0);
  assert.equal((await db.prepare("SELECT status FROM article_drafts WHERE id=1").first()).status,"draft");
  await licensedPhoto(1);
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

test("la photo publiée ne peut pas être remplacée par un visuel sans droits", async () => {
  const before=await db.prepare("SELECT image_url FROM article_drafts WHERE id=1").first();
  await mf.dispatchFetch("http://localhost/articles/1/image/resolve?draft=1&force=1", { method:"POST",headers:auth });
  const row=await db.prepare("SELECT status,image_url,image_kind FROM article_drafts WHERE id=1").first();
  assert.equal(row.status,"published");
  assert.equal(row.image_url,before.image_url);
  assert.equal(row.image_kind,"wikimedia");
});

test("sujet sensible : bloqué sans validation humaine, publiable après validation", async () => {
  await db.prepare("UPDATE article_drafts SET title = 'Procès des agresseurs : le verdict attendu à Nantes' WHERE id = 2").run();
  await licensedPhoto(2);
  await mf.dispatchFetch("http://localhost/admin/editorial/publish-conformant", { method: "POST", headers: auth });
  const blocked = await db.prepare("SELECT status, publication_blocked_reason FROM article_drafts WHERE id = 2").first();
  assert.equal(blocked.status, "draft");
  assert.equal(blocked.publication_blocked_reason, "SENSITIVE_REQUIRES_HUMAN");
  const approval = async () => (await (await mf.dispatchFetch("http://localhost/articles/admin?limit=100", { headers: auth })).json()).find((item) => String(item.id) === "2")?.sensitive_approval;
  assert.equal(await approval(), "required");
  const pending = async () => (await (await mf.dispatchFetch("http://localhost/articles/admin?sensitive=1", { headers: auth })).json()).map((item) => String(item.id));
  assert.ok((await pending()).includes("2"));
  const approve = await mf.dispatchFetch("http://localhost/admin/drafts/2/approve-sensitive", { method: "POST", headers: auth });
  assert.equal(approve.status, 200);
  assert.equal(await approval(), "approved");
  assert.ok(!(await pending()).includes("2"));
});

test("doublon : un brouillon identique à un article publié est bloqué", async () => {
  const title = (await db.prepare("SELECT title FROM article_drafts WHERE id = 1").first()).title;
  await db.prepare("UPDATE article_drafts SET title = ?, category = 'economie' WHERE id = 3").bind(`${title} à Nantes`).run();
  await licensedPhoto(3);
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

test("les brouillons et les commandes refusent une session absente",async()=>{
  for (const path of ["/drafts","/drafts/1","/admin/mission-control","/admin/editorial-run?action=all"]) {
    const response=await mf.dispatchFetch("http://localhost"+path,{method:path.includes("editorial-run")?"POST":"GET"});
    assert.equal(response.status,401,path);
  }
  assert.equal((await mf.dispatchFetch("http://localhost/admin/editorial-run?action=unknown",{headers:auth,method:"POST"})).status,400);
});

test("une panne du relecteur ne doit jamais approuver un brouillon",async()=>{
  await licensedPhoto(4);
  await db.prepare("UPDATE article_drafts SET title='Le port de Marseille prépare le retour des ferries',category='culture' WHERE id=4").run();
  outbound.failedReviews=0;
  outbound.aiDown=true;
  try {
    await mf.dispatchFetch("http://localhost/admin/editorial/publish-conformant",{headers:auth,method:"POST"});
    const row=await db.prepare("SELECT status FROM article_drafts WHERE id=4").first();
    assert.notEqual(row.status,"published");
    assert.ok(outbound.failedReviews>0);
  } finally {outbound.aiDown=false;}
});

test("fait central non confirmé : isolé, puis publié seulement après approbation humaine", async () => {
  const unlicensed = (await db.prepare("SELECT COUNT(*) AS n FROM article_drafts d WHERE d.status='published' AND NOT EXISTS (SELECT 1 FROM media_assets m WHERE m.id = d.featured_image_media_id AND m.rights_status = 'authorized')").first()).n;
  const submit = () => mf.dispatchFetch("http://localhost/admin/editorial/publish-conformant", { method: "POST", headers: auth });
  await licensedPhoto(5);
  await db.prepare("UPDATE article_drafts SET title='Un musée lillois rouvre après deux ans de travaux', category='science' WHERE id=5").run();
  assert.equal((await mf.dispatchFetch("http://localhost/admin/illustrations")).status, 401);
  const status = await mf.dispatchFetch("http://localhost/admin/illustrations", { headers: auth });
  assert.equal(status.status, 200);
  assert.equal((await status.json()).keyConfigured, false);
  await db.prepare("INSERT INTO image_briefs (article_key, input_hash, brief_json, fact_status, model) VALUES ('draft:5','x','{}','unverified','test')").run();
  await submit();
  const held = await db.prepare("SELECT status, publication_blocked_reason FROM article_drafts WHERE id=5").first();
  assert.deepEqual({ ...held }, { status: "draft", publication_blocked_reason: "FACT_CHECK_REQUIRED" });
  for (const [action, value] of [["lock", 1], ["unlock", 0]]) {
    assert.equal((await mf.dispatchFetch(`http://localhost/articles/5/image/${action}`, { method: "POST", headers: auth })).status, 200);
    assert.equal((await db.prepare("SELECT featured_image_locked AS l FROM article_drafts WHERE id=5").first()).l, value);
  }
  assert.equal((await mf.dispatchFetch("http://localhost/articles/999999/image/lock", { method: "POST", headers: auth })).status, 404);
  // Aucun bouton de l'administration ne contourne l'isolement.
  for (const path of ["publish", "force-publish"]) assert.equal((await mf.dispatchFetch(`http://localhost/articles/5/${path}`, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: "{}" })).status, 409, path);
  assert.equal((await mf.dispatchFetch("http://localhost/articles/5", { method: "PATCH", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify({ status: "published" }) })).status, 409);
  assert.deepEqual({ ...await db.prepare("SELECT status, publication_blocked_reason AS reason FROM article_drafts WHERE id=5").first() }, { status: "draft", reason: "FACT_CHECK_REQUIRED" });
  for (const [path, body] of [["repair-existing", { articleId: 5 }], ["repair-existing", { limit: 100 }], ["articles/5/repair", {}]]) {
    const response = await mf.dispatchFetch(`http://localhost/admin/editorial/${path}`, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify({ dryRun: false, publishIfValid: true, repairContent: false, repairImages: false, ...body }) });
    assert.equal(response.status, 200, path);
    assert.equal((await db.prepare("SELECT status FROM article_drafts WHERE id=5").first()).status, "draft", path);
  }
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM article_drafts d WHERE d.status='published' AND NOT EXISTS (SELECT 1 FROM media_assets m WHERE m.id = d.featured_image_media_id AND m.rights_status = 'authorized')").first()).n, unlicensed, "la réparation ne publie rien sans image autorisée");
  await db.prepare("UPDATE article_drafts SET status='draft' WHERE id=5").run();
  const approved = await mf.dispatchFetch("http://localhost/admin/illustrations/approve-facts", { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify({ articleId: 5 }) });
  assert.equal(approved.status, 200, await approved.text());
  await submit();
  assert.equal((await db.prepare("SELECT status FROM article_drafts WHERE id=5").first()).status, "published");
});

test("les originaux sans mention IA ne sont jamais servis", async () => {
  const bucket = await mf.getR2Bucket("MEDIA_BUCKET");
  await bucket.put("originals/draft-1/a.png", "original"); await bucket.put("articles/a.webp", "publique");
  assert.equal((await mf.dispatchFetch("http://localhost/media/articles/a.webp")).status, 200);
  for (const path of ["/media/originals/draft-1/a.png", "/media/ORIGINALS/draft-1/a.png", "/media/originals%2Fdraft-1%2Fa.png", "/media/%6Friginals/draft-1/a.png", "/media/x/../originals/draft-1/a.png"]) {
    assert.ok([401, 404].includes((await mf.dispatchFetch("http://localhost" + path)).status), path);
  }
});

test("une commande expirée quitte la file après quatre échecs",async()=>{
  const worker=await mf.getWorker();
  const body={type:"editorial_publish",created_at:"2001-01-01T00:00:00Z"};
  const msg={id:"expired-test",timestamp:new Date(),body,attempts:4};
  await worker.queue("test-queue",[msg]);
  const row=await db.prepare("SELECT count(*) n FROM editorial_dlq WHERE id='expired-test'").first();
  assert.equal(row.n,1);
});

test("les vrais déclencheurs collectent deux flux, ignorent les archives et regroupent sans doublon",async()=>{
  const worker=await mf.getWorker();
  const schedule=async cron=>{
    const report=await worker.scheduled({cron,scheduledTime:Date.now()});
    assert.equal(report.outcome,"ok",JSON.stringify(report));
    const row=await db.prepare("SELECT status,error_message FROM automation_runs WHERE cron=? ORDER BY started_at DESC LIMIT 1").bind(cron).first();
    assert.equal(row?.status,"completed",JSON.stringify(row));
  };
  await schedule("*/5 * * * *");
  await schedule("*/5 * * * *");
  await schedule("2-59/10 * * * *");
  await schedule("2-59/10 * * * *");
  const counts=await db.prepare("SELECT count(*) n,count(distinct ci.cluster_id) groups_count FROM raw_items r JOIN cluster_items ci ON r.id=ci.raw_item_id WHERE r.url LIKE '%/theatre'").first();
  assert.equal(counts.n,2);
  assert.equal(counts.groups_count,1);
  assert.equal((await db.prepare("SELECT count(*) n FROM raw_items WHERE url LIKE '%/ancien'").first()).n,0);
});

test("aucun appel réseau non prévu", () => {
  assert.deepEqual([...new Set(outbound.external)], []);
});
