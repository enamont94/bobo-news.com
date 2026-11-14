import test from "node:test";
import assert from "node:assert/strict";
import { declaredCreativeCommons } from "../src/media/article-image-pipeline";
import { hasReusableLicense } from "../src/media/photo-rights";

test("licence CC déclarée par la page source", () => {
  const html = '<meta name="author" content="Jeanne Martin"><link rel="license" href="https://creativecommons.org/licenses/by/4.0/">';
  assert.deepEqual(declaredCreativeCommons(html), { license: "cc-by-4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", creator: "Jeanne Martin" });
  assert.equal(declaredCreativeCommons("<p>Tous droits réservés</p>"), null);
});

test("photo d'article source : réutilisable seulement avec CC BY/BY-SA/CC0 et auteur", () => {
  const base = { provider: "article-source" as const, sourcePageUrl: "https://media.example/article", creator: "Jeanne Martin" };
  assert.equal(hasReusableLicense({ ...base, license: "cc-by-4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" }), true);
  assert.equal(hasReusableLicense({ ...base, license: "cc-by-nd-4.0", licenseUrl: "https://creativecommons.org/licenses/by-nd/4.0/" }), false);
  assert.equal(hasReusableLicense({ ...base }), false);
});

test("Pexels : licence Pexels, page pexels.com et photographe requis", () => {
  const ok = { provider: "pexels" as const, sourcePageUrl: "https://www.pexels.com/photo/123/", creator: "Ana", license: "pexels", licenseUrl: "https://www.pexels.com/license/" };
  assert.equal(hasReusableLicense(ok), true);
  assert.equal(hasReusableLicense({ ...ok, creator: "" }), false);
  assert.equal(hasReusableLicense({ ...ok, sourcePageUrl: "https://evil.example/photo" }), false);
});
