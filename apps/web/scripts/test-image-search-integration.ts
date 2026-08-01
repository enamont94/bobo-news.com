import assert from "node:assert/strict";
import { searchBestImage } from "../src/lib/server/image-search-service";

const originalFetch = globalThis.fetch;
let serperCalls = 0;
let imageCalls = 0;

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  if (url === "https://google.serper.dev/images") {
    serperCalls += 1;
    assert.equal(init?.method, "POST");
    assert.equal((init?.headers as Record<string, string>)["X-API-KEY"], process.env.SERPER_API_KEY ?? undefined);
    return new Response(JSON.stringify({ images: [
      { title: "Assemblée générale ONU", imageUrl: "https://images.example.test/assembly.jpg", thumbnailUrl: "https://images.example.test/thumb.jpg", imageWidth: 1600, imageHeight: 900, source: "United Nations", domain: "un.org", link: "https://un.org/assembly", position: 1 },
    ] }), { status: 200, headers: { "content-type": "application/json" } });
  }
  imageCalls += 1;
  const bytes = new Uint8Array(1024);
  bytes.set([0xff, 0xd8, 0xff, 0xd9]);
  return new Response(bytes, { status: 200, headers: { "content-type": "image/jpeg" } });
}) as typeof fetch;

(async () => {
  process.env.SERPER_API_KEY = process.env.SERPER_API_KEY || "test-key";
  const query = `integration-${Date.now()}`;
  const first = await searchBestImage(query);
  assert.equal(first.selected?.provider, "serper");
  assert.equal(first.selected?.rightsStatus, "pending_review");
  assert.equal(first.selected?.validationStatus, "validated");
  assert.equal(serperCalls, 1);

  const second = await searchBestImage(query);
  assert.equal(second.cacheHit, true);
  assert.equal(serperCalls, 1);
  assert.equal(imageCalls, 1);
  console.log("Image search integration tests passed.");
})().finally(() => { globalThis.fetch = originalFetch; });
