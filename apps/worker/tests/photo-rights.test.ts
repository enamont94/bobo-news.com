import assert from "node:assert/strict";
import test from "node:test";
import { hasReusableLicense } from "../src/media/photo-rights";

const licensed = { provider: "wikimedia-commons" as const, license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/", creator: "Photographe", sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Example.jpg" };
test("requires explicit reusable rights, provenance and attribution", () => {
  assert.equal(hasReusableLicense(licensed), true);
  assert.equal(hasReusableLicense({ ...licensed, license: "CC BY-SA 3.0 IGO", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/igo/deed.en" }), true);
  assert.equal(hasReusableLicense({ ...licensed, license: "CC BY-NC 4.0" }), false);
  assert.equal(hasReusableLicense({ ...licensed, license: "CC BY-ND 4.0" }), false);
  assert.equal(hasReusableLicense({ ...licensed, license: undefined }), false);
  assert.equal(hasReusableLicense({ ...licensed, creator: "" }), false);
  assert.equal(hasReusableLicense({ ...licensed, licenseUrl: "https://creativecommons.org.evil.test/licenses/by-sa/4.0/" }), false);
  // Nouvelle règle : photo de l'article source acceptée seulement si la page
  // déclare elle-même une licence CC réutilisable (sinon : refus).
  assert.equal(hasReusableLicense({ ...licensed, provider: "article-source" }), true);
  assert.equal(hasReusableLicense({ ...licensed, provider: "article-source", license: undefined, licenseUrl: undefined }), false);
  assert.equal(hasReusableLicense({ ...licensed, provider: "google-cse" }), false);
  assert.equal(hasReusableLicense({ ...licensed, license: "cc0", creator: "", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/" }), true);
});

test("domaine public déclaré par Commons sans adresse CC (photos de la Nasa) : accepté avec page et auteur, jamais sans", () => {
  const nasa = { ...licensed, license: "public-domain", licenseUrl: "", creator: "NASA/Joel Kowsky" };
  assert.equal(hasReusableLicense(nasa), true);
  assert.equal(hasReusableLicense({ ...nasa, creator: "" }), false);
  assert.equal(hasReusableLicense({ ...nasa, creator: "Official White House Photo by Daniel Torok" }), true);
  for (const creator of ["Unknown author", "Jean Dupont", "Nasatya Rao", "White Houses Studio", "Kremlin.ru"]) assert.equal(hasReusableLicense({ ...nasa, creator }), false, creator);
  assert.equal(hasReusableLicense({ ...nasa, provider: "openverse" }), false);
  assert.equal(hasReusableLicense({ ...nasa, sourcePageUrl: "https://example.com/photo" }), false);
  assert.equal(hasReusableLicense({ ...nasa, license: "cc-by-4.0" }), false, "une licence CC garde son adresse obligatoire");
  assert.equal(hasReusableLicense({ ...nasa, licenseUrl: "https://example.com/licence" }), false);
});
