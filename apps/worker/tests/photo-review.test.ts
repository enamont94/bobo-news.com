import assert from "node:assert/strict";
import test from "node:test";
import { parsePhotoReview, reviewPhoto } from "../src/media/photo-review";
import { isUsablePhoto, relevanceOf } from "../src/media/article-image-pipeline";

const verdict = { relevant: true, photo: true, mediaLogo: false, overlayText: false, synthetic: false, confidence: 0.95 };
const response = (fields = {}) => ({ response: JSON.stringify({ ...verdict, ...fields }) });

test("accepts only a complete confident visual verdict", () => {
  assert.equal(parsePhotoReview(response()).accepted, true);
  for (const output of [{}, { response: "yes" }, { response: '{"relevant":true}' }, response({ mediaLogo: "false" }), response({ confidence: 4 })]) {
    assert.equal(parsePhotoReview(output).accepted, false);
    assert.equal(parsePhotoReview(output).unavailable, true);
  }
});

test("rejects RMC corner marks, news thumbnails, synthetic scenes and unrelated presenters", () => {
  assert.equal(parsePhotoReview(response({ mediaLogo: true })).reason, "PHOTO_MEDIA_LOGO");
  assert.equal(parsePhotoReview(response({ overlayText: true })).reason, "PHOTO_OVERLAY_TEXT");
  assert.equal(parsePhotoReview(response({ synthetic: true })).reason, "PHOTO_NOT_DOCUMENTARY");
  assert.equal(parsePhotoReview(response({ relevant: false })).reason, "PHOTO_UNRELATED_SUBJECT");
  assert.equal(parsePhotoReview(response({ confidence: 0.89 })).reason, "PHOTO_UNCERTAIN");
});

const candidate = { title: "Hakimi PSG entraînement", imageUrl: "https://example.org/hakimi.jpg", sourcePageUrl: "https://example.org/hakimi", sourceDomain: "example.org", width: 1600, height: 900 };
test("press provenance is rejected even for relaxed RSS/source candidates", () => {
  for (const host of ["rmcsport.bfmtv.com", "www.publicsenat.fr", "www.numerama.com"]) {
    assert.equal(isUsablePhoto({ ...candidate, sourcePageUrl: `https://${host}/hakimi` }, true), false);
    assert.equal(isUsablePhoto({ ...candidate, sourceDomain: host }, true), false);
  }
  assert.equal(isUsablePhoto(candidate), true);
});

test("relevance uses whole words, not accidental substrings", () => {
  assert.equal(relevanceOf({ ...candidate, title: "martin", imageUrl: "https://example.org/a.jpg", sourcePageUrl: "https://example.org/photo" }, ["mars"]), 0);
  assert.equal(relevanceOf({ ...candidate, title: "Mars rover" }, ["mars"]), 1);
});

function fakeDb(used = 0) {
  return { prepare: () => ({ bind() { return this; }, run: async () => ({}), first: async () => ({ used, exhausted: 0 }) }) };
}

test("no AI or exhausted budget never authorizes a photo", async () => {
  const image = { bytes: new Uint8Array([1, 2, 3]).buffer, mimeType: "image/webp" };
  const article = { title: "Les chauves-souris" };
  const db = fakeDb() as never;
  assert.equal((await reviewPhoto({ DB: db }, image, article)).unavailable, true);
  let calls = 0;
  const AI = { run: async () => { calls++; return response(); } };
  assert.equal((await reviewPhoto({ DB: fakeDb(10000) as never, AI }, image, article)).reason, "PHOTO_REVIEW_QUOTA");
  assert.equal(calls, 0);
});

test("passes real image bytes to inference; model failures fail closed", async () => {
  const image = { bytes: new Uint8Array([1, 2, 3]).buffer, mimeType: "image/webp" };
  const env = { DB: fakeDb() as never, WORKERS_AI_DAILY_NEURONS: "100000", AI: { run: async (_model: string, input: Record<string, unknown>) => {
    assert.ok(JSON.stringify(input).includes("data:image/webp;base64,AQID"));
    return response({ relevant: false });
  } } };
  assert.equal((await reviewPhoto(env, image, { title: "Les chauves-souris" })).reason, "PHOTO_UNRELATED_SUBJECT");
  env.AI.run = async () => { throw new Error("provider unavailable"); };
  assert.equal((await reviewPhoto(env, image, { title: "PSG" })).unavailable, true);
});

 test("backfill quarantines rejected photos but retains photos when audit is unavailable", async () => {
  const { resolveAndPersistArticleImage } = await import("../src/media/article-image-pipeline");
  const previousFetch = globalThis.fetch;
  const bytes = new Uint8Array(128); bytes.set([0xff, 0xd8, 0xff]);
  globalThis.fetch = async () => new Response(bytes, { headers: { "content-type": "image/jpeg" } });
  try {
    for (const mode of ["rejected", "unavailable", "accepted", "rights-missing"]) {
      const statements: string[] = [];
      const DB = { prepare: (sql: string) => ({ bind() { return this; },
        run: async () => { statements.push(sql); return { meta: { changes: 1 } }; },
        first: async () => sql.includes("SELECT image_url") ? { image_url: "https://example.org/photo.jpg", featured_image_media_id: "media-test" } : sql.includes("SELECT rights_status") ? { rights_status: mode === "rights-missing" ? "pending_review" : "authorized", width: 1200, height: 675, copyright_notice: "CC BY 4.0" } : { used: 0, exhausted: 0 },
      }) };
      const AI = { run: async () => { if (mode === "unavailable") throw new Error("offline"); return response({ mediaLogo: mode === "rejected" }); } };
      const result = await resolveAndPersistArticleImage({ DB: DB as never, AI, IMAGES: { info: async () => ({ width: 1200, height: 675 }) } as never, WORKERS_AI_DAILY_NEURONS: "100000" }, { id: "test", title: "PSG et Hakimi" }, "articles", { forceSearch: true });
      assert.equal(statements.some(sql => sql.includes("THEN 'draft'")), mode === "rejected");
      assert.equal(result.status, (mode === "rejected" || mode === "rights-missing") ? "image-provider-not-configured" : mode === "unavailable" ? "review-pending" : "kept");
    }
  } finally { globalThis.fetch = previousFetch; }
 });
