import assert from "node:assert/strict";
import test from "node:test";
import { createMediaAsset } from "../src/media/media-library";
import { isUsablePhoto } from "../src/media/article-image-pipeline";

const image = { bytes: new ArrayBuffer(1), mimeType: "image/webp", extension: "webp" as const, width: 1600, height: 900, sha256: "a".repeat(64), sizeBytes: 1 };
const candidate = { title: "Photo", imageUrl: "https://example.org/a.jpg", thumbnailUrl: "https://example.org/a.jpg", sourcePageUrl: "https://example.org/page", sourceDomain: "example.org", sourceName: "example.org", width: 1600, height: 900, providerPosition: 1 };

test("le mode Google refuse tout fournisseur qui n'est pas Google", async () => {
  await assert.rejects(createMediaAsset({} as any, {} as any, image, { ...candidate, provider: "openverse" }, "q", "", "t", "1", "google-editorial"), /PHOTO_RIGHTS_UNVERIFIED/);
});
test("sans licence vérifiée, un résultat Google reste refusé en mode licencié", async () => {
  await assert.rejects(createMediaAsset({} as any, {} as any, image, { ...candidate, provider: "google-cse" }, "q", "", "t", "1"), /PHOTO_RIGHTS_UNVERIFIED/);
});
test("les logos et filigranes Google sont écartés avant téléchargement", () => {
  assert.equal(isUsablePhoto({ ...candidate }), true);
  assert.equal(isUsablePhoto({ ...candidate, imageUrl: "https://example.org/site-logo.jpg" }), false);
  assert.equal(isUsablePhoto({ ...candidate, title: "Photo watermark" }), false);
  assert.equal(isUsablePhoto({ ...candidate, sourceDomain: "shutterstock.com", sourcePageUrl: "https://www.shutterstock.com/x" }), false);
});
