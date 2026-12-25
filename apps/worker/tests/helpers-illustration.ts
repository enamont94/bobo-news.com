import { DatabaseSync } from "node:sqlite";

/** D1 en mémoire (SQLite réel) : les requêtes du moteur sont exécutées, pas simulées. */
export function memoryD1() {
  const sqlite = new DatabaseSync(":memory:");
  const prepare = (sql: string) => {
    let values: unknown[] = [];
    const statement = {
      bind(...input: unknown[]) { values = input; return statement; },
      async run() { const result = sqlite.prepare(sql).run(...values as never[]); return { meta: { changes: Number(result.changes) } }; },
      async all() { return { results: sqlite.prepare(sql).all(...values as never[]) }; },
      async first() { return sqlite.prepare(sql).get(...values as never[]) ?? null; },
    };
    return statement;
  };
  const db = { prepare, batch: async (list: Array<{ run(): Promise<unknown> }>) => { sqlite.exec("BEGIN"); try { const out = []; for (const item of list) out.push(await item.run()); sqlite.exec("COMMIT"); return out; } catch (error) { sqlite.exec("ROLLBACK"); throw error; } } };
  sqlite.exec(`
    CREATE TABLE article_drafts (id INTEGER PRIMARY KEY, cluster_id INTEGER, title TEXT, slug TEXT, excerpt TEXT, content TEXT, category TEXT, tags TEXT, status TEXT, published_at TEXT, created_at TEXT, updated_at TEXT,
      image_url TEXT, featured_image_url TEXT, featured_image_media_id TEXT, featured_image_locked INTEGER, image_alt TEXT, image_credit TEXT, image_source TEXT, image_kind TEXT, image_query TEXT, image_source_url TEXT, image_source_page TEXT,
      image_strategy TEXT, image_status TEXT, image_search_status TEXT, image_search_provider TEXT, image_search_completed INTEGER, image_search_locked INTEGER, image_search_completed_at TEXT, image_search_started_at TEXT, image_search_trace TEXT, publication_blocked_reason TEXT);
    CREATE TABLE media_assets (id TEXT PRIMARY KEY, type TEXT, status TEXT DEFAULT 'active', original_source_url TEXT, original_source_domain TEXT, original_provider TEXT, original_result_id TEXT, storage_provider TEXT, storage_key_original TEXT, storage_key_thumbnail TEXT, storage_key_card TEXT, storage_key_article TEXT, public_url_article TEXT, mime_type TEXT, extension TEXT, width INTEGER, height INTEGER, aspect_ratio REAL, size_bytes INTEGER, sha256_hash TEXT UNIQUE, title TEXT, alt_text TEXT, caption TEXT, credit TEXT, copyright_notice TEXT, search_query TEXT, normalized_search_query TEXT, category TEXT, quality_score REAL, relevance_score REAL, rights_status TEXT, validation_status TEXT);
    CREATE TABLE raw_items (id INTEGER PRIMARY KEY, source_id INTEGER, title TEXT, description TEXT, url TEXT, published_at TEXT);
    CREATE TABLE cluster_items (cluster_id INTEGER, raw_item_id INTEGER);
    CREATE TABLE sources (id INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE photo_branding (article_id INTEGER, branded_url TEXT, state TEXT);
    CREATE TABLE workers_ai_usage (day TEXT NOT NULL, stage TEXT NOT NULL, neurons REAL NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0, failures INTEGER NOT NULL DEFAULT 0, exhausted INTEGER NOT NULL DEFAULT 0, exhausted_at TEXT, PRIMARY KEY (day, stage));
    CREATE TABLE image_processing_locks (article_id TEXT PRIMARY KEY, locked_at TEXT, expires_at TEXT);
    INSERT INTO sources VALUES (1, 'France Info');
    INSERT INTO raw_items VALUES (1, 1, 'Des maires refusent une prime', 'Plusieurs maires ruraux refusent la prime.', 'https://franceinfo.fr/x', '2026-12-24');
    INSERT INTO cluster_items VALUES (10, 1);`);
  return { sqlite, db: db as never };
}
export const BODY = "Plusieurs maires de communes rurales refusent la prime annoncée par le gouvernement. ".repeat(80);
export function addArticle(sqlite: DatabaseSync, id: number, fields: Record<string, unknown> = {}) {
  const row = { id, cluster_id: 10, title: "Des maires refusent la prime du gouvernement", excerpt: "Une prime contestée.", content: BODY, category: "politique", status: "draft", ...fields };
  sqlite.prepare(`INSERT INTO article_drafts (${Object.keys(row).join(",")}) VALUES (${Object.keys(row).map(() => "?").join(",")})`).run(...Object.values(row) as never[]);
}

/** R2 et Cloudflare Images factices : enregistrent ce qui est écrit et demandé. */
export function fakeMedia(size = { width: 2752, height: 1536 }) {
  const files = new Map<string, { bytes: ArrayBuffer; options: any }>();
  const renders: Array<{ transform: any; draws: any[]; output: any }> = [];
  let serial = 0;
  const bucket = {
    put: async (key: string, bytes: ArrayBuffer, options: unknown) => { files.set(key, { bytes, options }); },
    get: async (key: string) => { const file = files.get(key); return file ? { arrayBuffer: async () => new Uint8Array(file.bytes as never).slice().buffer } : null; },
    head: async (key: string) => files.has(key) ? {} : null,
  };
  const images = {
    info: async () => size,
    input: () => {
      const render = { transform: null as any, draws: [] as any[], output: null as any };
      const chain = {
        transform(value: unknown) { render.transform = value; return chain; },
        draw(_image: unknown, value: unknown) { render.draws.push(value); return chain; },
        async output(value: unknown) { render.output = value; renders.push(render); return { response: () => new Response(new Uint8Array([++serial, 1, 2, 3])) }; },
      };
      return chain;
    },
  };
  return { files, renders, bucket: bucket as never, images: images as never };
}

export const BRIEF = {
  fact_status: "verified", verified_facts: ["Several rural mayors refuse the bonus."], unverified_claims: [], people: [], places: ["France"], organizations: [], events: [], themes: ["local politics"],
  visual_subject: "A French rural town hall desk with a tricolour sash beside an unopened official envelope.", photo_prompt: "Close photograph of a tricolour mayor sash on an oak desk, 85 mm lens, soft window light.", must_show: ["tricolour mayor sash"], must_avoid: ["protest"], sensitive: false, treatment: "photographic",
};
export const GOOD = { observed: "A mayor's sash on a desk.", unrelated: false, misleading_event: false, wrong_context: false, real_person: false, text_or_watermark: false, logo: false, graphic_content: false, defects: [{ criterion: "visual", severity: "minor", what: "Slightly flat light." }] };

type Script = { brief?: unknown[]; verdicts?: unknown[]; image?: (n: number, model: string) => Response | null };
/** Remplace fetch : seules les adresses Gemini répondent, tout autre appel échoue. */
export function geminiFetch(script: Script) {
  const calls = { image: [] as any[], text: [] as any[], other: [] as string[], keys: new Set<string | null>() };
  const reply = (parts: unknown[]) => new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { headers: { "content-type": "application/json" } });
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (!url.startsWith("https://generativelanguage.googleapis.com/")) { calls.other.push(url); return new Response(JSON.stringify({ query: { pages: {} } }), { headers: { "content-type": "application/json" } }); }
    calls.keys.add(new Headers(init?.headers).get("x-goog-api-key"));
    const body = JSON.parse(String(init?.body)); const model = url.match(/models\/([^:]+)/)![1];
    if (body.generationConfig.responseModalities) {
      calls.image.push({ model, body });
      const custom = script.image?.(calls.image.length, model);
      return custom ?? reply([{ thought: true, inlineData: { mimeType: "image/png", data: btoa("draft") } }, { inlineData: { mimeType: "image/png", data: btoa(`final-${calls.image.length}-${Math.random()}`) } }]);
    }
    calls.text.push({ model, body });
    const isBrief = !body.contents[0].parts.some((part: any) => part.inlineData);
    const list = isBrief ? script.brief ?? [BRIEF] : script.verdicts ?? [GOOD];
    const value = list.length > 1 ? list.shift() : list[0];
    if (value instanceof Response) return value.clone();
    return reply([{ text: typeof value === "string" ? value : JSON.stringify(value) }]);
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = original; } };
}
export const secondAi = (answer: unknown = { observed: "sash", related: true, misleading: false, lettering: false, reason: "ok" }) => ({ calls: 0, async run() { this.calls++; if (answer instanceof Error) throw answer; return { response: JSON.stringify(answer) }; } });
