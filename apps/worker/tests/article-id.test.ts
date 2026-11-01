import assert from "node:assert/strict";
import test from "node:test";
import { articleIdentifierFromUnknown } from "../src/article-id";

test("queue keeps string article IDs as well as numeric drafts", () => {
  assert.equal(articleIdentifierFromUnknown("art-001"), "art-001");
  assert.equal(articleIdentifierFromUnknown("00012"), "00012");
  assert.equal(articleIdentifierFromUnknown(2482), 2482);
  assert.equal(articleIdentifierFromUnknown(0), 0);
  for (const value of ["", "  ", undefined, null, {}, NaN, Infinity]) assert.equal(articleIdentifierFromUnknown(value), undefined);
});
