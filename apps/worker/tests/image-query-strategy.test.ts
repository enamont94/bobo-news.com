import assert from "node:assert/strict";
import test from "node:test";
import { generateImageSearchQuery } from "../src/media/image-query-generator.ts";

test("image queries contain the visual subject and an editorial photo intent", () => {
  const plan = generateImageSearchQuery({
    title: "Le maïs OGM MON810 de Monsanto reste interdit en France",
    category: "France",
  });

  assert.match(plan.primaryQuery, /maïs|MON810/i);
  assert.match(plan.primaryQuery, /Monsanto/i);
  assert.match(plan.primaryQuery, /photo|actualité/i);
  assert.ok(plan.primaryQuery.split(/\s+/).length <= 7);
});
