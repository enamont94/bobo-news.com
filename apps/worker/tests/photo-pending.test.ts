import test from "node:test";
import assert from "node:assert/strict";

test("sans photo notée ≥ 75 : IMAGE_PENDING, aucun visuel générique, publication bloquée", async () => {
  const { resolveAndPersistArticleImage } = await import("../src/media/article-image-pipeline");
  const previousFetch = globalThis.fetch;
  const requested: string[] = [];
  // Wikipédia, Wikidata et Commons ne renvoient rien de pertinent.
  globalThis.fetch = (async (input: RequestInfo | URL) => { requested.push(String(input)); return new Response(JSON.stringify({ query: { pages: {} } }), { headers: { "content-type": "application/json" } }); }) as typeof fetch;
  const statements: string[] = [];
  const puts: string[] = [];
  const DB = { prepare: (sql: string) => ({ bind() { return this; },
    run: async () => { statements.push(sql); return { meta: { changes: 1 } }; },
    all: async () => ({ results: [] }),
    first: async () => (sql.includes("SELECT image_url") ? {} : sql.includes("COUNT(*)") ? { n: 0 } : null),
  }), batch: async () => [] };
  const MEDIA_BUCKET = { put: async (key: string) => { puts.push(key); }, head: async () => null, get: async () => null };
  try {
    const result = await resolveAndPersistArticleImage({ DB: DB as never, MEDIA_BUCKET: MEDIA_BUCKET as never, MEDIA_PUBLIC_URL: "https://media.example", IMAGES: {} as never, IMAGE_SOURCE_MODE: "licensed" },
      { id: "42", title: "Maserati s'allie à JAC et Huawei pour électrifier son futur Levante", category: "tech", content: "Le constructeur Maserati a signé un accord." }, "article_drafts", { forceSearch: true });
    assert.equal(result.status, "image_pending");
    assert.equal(result.imageUrl, null);
    assert.equal(puts.length, 0, "aucun fichier (ni visuel typographique) écrit dans R2");
    assert.ok(statements.some((sql) => sql.includes("PHOTO_IMAGE_PENDING")), "publication bloquée");
    assert.ok(requested.some((url) => url.includes("wikipedia.org")), "recherche d'entités effectuée");
    assert.ok(!requested.some((url) => /google|serper|apify|brightdata|pexels/.test(url)), "aucun fournisseur payant ou sans licence");
  } finally { globalThis.fetch = previousFetch; }
});
