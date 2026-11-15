import assert from "node:assert/strict";
import test from "node:test";
import { isValidAccountUrl } from "../src/social";

test("adresses de comptes : https, bon domaine, chemin obligatoire", () => {
  assert.equal(isValidAccountUrl("facebook", "https://www.facebook.com/bobonews"), true);
  assert.equal(isValidAccountUrl("facebook", "http://www.facebook.com/bobonews"), false, "http refusé");
  assert.equal(isValidAccountUrl("facebook", "https://www.facebook.com/"), false, "profil manquant");
  assert.equal(isValidAccountUrl("facebook", "https://facebook.com.evil.fr/bobonews"), false, "faux domaine");
  assert.equal(isValidAccountUrl("x", "https://twitter.com/bobonews"), true);
  assert.equal(isValidAccountUrl("bluesky", "https://bsky.app/profile/bobonews.bsky.social"), true);
  assert.equal(isValidAccountUrl("telegram", "https://t.me/bobonews"), true);
  assert.equal(isValidAccountUrl("threads", "https://www.threads.net/@bobonews"), true);
  assert.equal(isValidAccountUrl("instagram", 42), false);
});
