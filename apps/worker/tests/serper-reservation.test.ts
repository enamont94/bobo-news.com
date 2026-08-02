import assert from "node:assert/strict";
import test from "node:test";
import { reserveSerperCall } from "../src/media/article-image-pipeline";

test("réserve au maximum un crédit Serper par article sous concurrence", async () => {
  const reserved = new Set<string>();
  const db = {
    prepare() {
      return {
        bind(_id: string, articleId: string) {
          return {
            async run() {
              const first = !reserved.has(articleId);
              if (first) reserved.add(articleId);
              return { meta: { changes: first ? 1 : 0 } };
            },
          };
        },
      };
    },
  } as any;

  const results = await Promise.all(
    Array.from({ length: 20 }, () => reserveSerperCall(db, "article-1", "Affaire Delphine Jubillar")),
  );

  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(reserved.size, 1);
});
