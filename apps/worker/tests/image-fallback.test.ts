import assert from "node:assert/strict";
import test from "node:test";
import { isGoogleBlockedPage } from "../../web/src/lib/server/google-images-scraper.ts";

test("détecte explicitement la page /sorry de Google", () => {
  assert.equal(isGoogleBlockedPage("https://www.google.com/sorry/index", "trafic exceptionnel"), true);
  assert.equal(isGoogleBlockedPage("https://www.google.com/search?tbm=isch", "Résultats Images"), false);
});
