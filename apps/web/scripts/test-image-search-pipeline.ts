import assert from "node:assert/strict";
import { buildImageQuery } from "../src/lib/server/image-search-query";
import { imageSearchCacheKey, MemoryImageSearchCache } from "../src/lib/server/image-search-cache";
import { assertSafeImageUrl } from "../src/lib/server/image-search-validation";
import { mapSerperImage } from "../src/lib/server/serper-client";

assert.equal(buildImageQuery("L'Assemblée générale des Nations unies à New York"), "assemblee generale nations unies new york".split(" ").slice(0, 8).join(" "));
(async () => {
  assert.equal(await imageSearchCacheKey("Tour Eiffel Paris"), await imageSearchCacheKey("tour eiffel paris"));

  const cache = new MemoryImageSearchCache();
  const value = { selected: null, candidates: [], query: "test", cacheHit: false, httpStatus: 200, durationMs: 1 };
  await cache.set("key", value, 1000);
  assert.equal((await cache.get("key"))?.query, "test");
  assert.equal(assertSafeImageUrl("https://example.com/image.jpg").protocol, "https:");
  assert.throws(() => assertSafeImageUrl("http://127.0.0.1/image.jpg"), /HTTPS|PRIVATE/);
  assert.equal(mapSerperImage({ imageUrl: "https://example.com/image.jpg", link: "https://example.com/article", domain: "example.com", imageWidth: 1200, imageHeight: 800, position: 1 }, "example image")?.provider, "serper");

  console.log("Image search pipeline tests passed.");
})();
