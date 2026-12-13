import test from "node:test";
import assert from "node:assert/strict";
import { firstBlocker, summarizeFunnel, type DraftFacts } from "../src/content/publication-funnel";

const ready: DraftFacts = { status: "draft", contentLength: 6000, category: "france", hasImageUrl: true, photoVerified: true, freshSources: true };

test("un brouillon conforme attend la relecture", () => {
  assert.equal(firstBlocker(ready), "AWAITING_REVIEW");
});

test("la première règle bloquante suit l'ordre réel du pipeline", () => {
  assert.equal(firstBlocker({ ...ready, freshSources: false, contentLength: 10 }), "STALE_SOURCES");
  assert.equal(firstBlocker({ ...ready, contentLength: 4999 }), "CONTENT_TOO_SHORT");
  assert.equal(firstBlocker({ ...ready, category: "economie" }), "AWAITING_REVIEW");
  assert.equal(firstBlocker({ ...ready, category: "inconnue" }), "INVALID_CATEGORY");
  assert.equal(firstBlocker({ ...ready, hasImageUrl: false, photoVerified: false }), "MISSING_IMAGE");
  assert.equal(firstBlocker({ ...ready, photoVerified: false }), "PHOTO_RIGHTS_OR_HD_UNVERIFIED");
  assert.equal(firstBlocker({ ...ready, sensitive: true }), "SENSITIVE_REQUIRES_HUMAN");
  assert.equal(firstBlocker({ ...ready, sensitive: true, humanApproved: true }), "AWAITING_REVIEW");
  assert.equal(firstBlocker({ ...ready, status: "review_rejected" }), "REVIEW_REJECTED");
  assert.equal(firstBlocker({ ...ready, status: "published" }), null);
});

test("incident reproduit : 34 brouillons sans photo vérifiée = 0 refus, 0 publication, 34 bloqués", () => {
  const drafts = Array.from({ length: 34 }, () => ({ ...ready, photoVerified: false }));
  const funnel = summarizeFunnel({ windowHours: 24, rawItems: 352, clusters: 120, drafts });
  assert.equal(funnel.published, 0);
  assert.equal(funnel.rejected, 0);
  assert.equal(funnel.blocked, 34);
  assert.deepEqual(funnel.blockers.map((entry) => [entry.code, entry.count]), [["PHOTO_RIGHTS_OR_HD_UNVERIFIED", 34]]);
  assert.equal(funnel.conversion.draftsPerRawItem, 9.7);
  assert.equal(funnel.conversion.publishedPerDraft, 0);
});
