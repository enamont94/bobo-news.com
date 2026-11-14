import test from "node:test";
import assert from "node:assert/strict";
import { detectContentNature } from "../src/lib/content-nature";

test("nature éditoriale détectée par règles fixes", () => {
  assert.equal(detectContentNature({ title: "Grève à la SNCF ce lundi" }), "actualite");
  assert.equal(detectContentNature({ title: "Pourquoi les prix de l'énergie remontent" }), "decryptage");
  assert.equal(detectContentNature({ title: "Comment fonctionne le prélèvement à la source" }), "pedagogique");
  assert.equal(detectContentNature({ title: "Tribune : sauver nos librairies" }), "opinion");
  assert.equal(detectContentNature({ title: "Les nouveautés de la rentrée", tags: ["Partenariat"] }), "sponsorise");
});
