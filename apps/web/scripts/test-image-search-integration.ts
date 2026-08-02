import assert from "node:assert/strict";
import { searchBestImage } from "../src/lib/server/image-search-service";

const originalFetch = globalThis.fetch;
let serperCalls = 0;
globalThis.fetch = (async (input: RequestInfo | URL) => {
  if (String(input) === "https://google.serper.dev/images") serperCalls += 1;
  return new Response(null, { status: 500 });
}) as typeof fetch;

(async () => {
  const first = await searchBestImage(`integration-${Date.now()}`);
  assert.equal(first.selected, null);
  assert.equal(serperCalls, 0);
  const second = await searchBestImage("same-query");
  assert.equal(second.selected, null);
  assert.equal(serperCalls, 0);
  console.log("Next.js image search boundary test passed.");
})().finally(() => { globalThis.fetch = originalFetch; });
