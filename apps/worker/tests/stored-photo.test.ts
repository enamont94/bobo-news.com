import assert from "node:assert/strict";
import test from "node:test";
import { readStoredPhoto } from "../src/media/stored-photo";

test("reads own pictures from R2, leaving external hosts to the downloader", async () => {
  const keys: string[] = [];
  const bucket = { get: async (key: string) => { keys.push(key); return { arrayBuffer: async () => new Uint8Array([1, 2]).buffer, httpMetadata: {contentType: "image/webp"} }; } } as never;
  const base = "https://example.workers.dev/media";
  assert.equal((await readStoredPhoto(bucket, base, base + "/articles/a.webp"))?.mimeType, "image/webp");
  assert.deepEqual(keys, ["articles/a.webp"]);
  assert.equal(await readStoredPhoto(bucket, base, "https://other.example/media/a.webp"), null);
  assert.equal(await readStoredPhoto(bucket, base, "https://example.workers.dev/media-other/a.webp"), null);
  await assert.rejects(readStoredPhoto({get: async () => null} as never, base, base + "/missing.webp"), /OBJECT_MISSING/);
});
