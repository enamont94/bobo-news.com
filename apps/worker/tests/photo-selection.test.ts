import assert from "node:assert/strict";
import test from "node:test";
import { isUsablePhoto, photoCredit, relevanceOf, relevanceTerms } from "../src/media/article-image-pipeline";
import { extractArticleEntities } from "../src/media/image-query-generator";

const photo = { title: "Emmanuel Macron à l'Élysée", imageUrl: "https://example.org/photos/macron-elysee.jpg", sourcePageUrl: "https://example.org/macron-elysee-reunion", sourceDomain: "example.org", width: 1600, height: 900 };

test("retient les mots du sujet de l'article", () => {
    const title = "Emmanuel Macron réunit le gouvernement à l'Élysée";
    const terms = relevanceTerms(title, extractArticleEntities({ title }));
    for (const word of ["macron", "elysee", "gouvernement"]) assert.ok(terms.includes(word), word);
    assert.ok(relevanceOf(photo, terms) >= 2);
    assert.equal(relevanceOf({ ...photo, title: "Paysage de montagne", imageUrl: "https://example.org/a.jpg", sourcePageUrl: "https://example.org/montagne" }, terms), 0);
  });

test("accepte une photo paysage de bonne taille", () => {
    assert.equal(isUsablePhoto(photo), true);
  });

test("refuse logos, cartes, illustrations, formats verticaux et banques filigranées", () => {
    assert.equal(isUsablePhoto({ ...photo, imageUrl: "https://example.org/logo-parti.png" }), false);
    assert.equal(isUsablePhoto({ ...photo, title: "Carte de France.svg" }), false);
    assert.equal(isUsablePhoto({ ...photo, imageUrl: "https://example.org/illustration-vector.jpg" }), false);
    assert.equal(isUsablePhoto({ ...photo, width: 600, height: 900 }), false);
    assert.equal(isUsablePhoto({ ...photo, width: 400, height: 250 }), false);
    assert.equal(isUsablePhoto({ ...photo, sourceDomain: "www.shutterstock.com", sourcePageUrl: "https://www.shutterstock.com/fr/image-photo/1" }), false);
    assert.equal(isUsablePhoto({ ...photo, imageUrl: "https://pbs.twimg.com/media/abc.jpg" }), false);
  });

test("crédite la photo sans nommer un média concurrent", () => {
    assert.equal(photoCredit({ sourcePageUrl: "https://www.lemonde.fr/article", sourceDomain: "img.lemde.fr", imageUrl: "https://img.lemde.fr/a.jpg" }), "© BoboNews / BoboProd");
    assert.equal(photoCredit({ sourcePageUrl: "https://www.elysee.fr/actualites", sourceDomain: "elysee.fr", imageUrl: "https://elysee.fr/a.jpg" }), "Source : elysee.fr");
  });

test("économie de crédits Google : 26 requêtes toujours réservées aux nouveaux articles", async () => {
  const { canSpendGoogleQuery, googleQuotaDay } = await import("../src/media/article-image-pipeline");
  assert.equal(canSpendGoogleQuery(0, "backfill"), true);
  assert.equal(canSpendGoogleQuery(73, "backfill"), true);
  assert.equal(canSpendGoogleQuery(74, "backfill"), false);
  assert.equal(canSpendGoogleQuery(74, "new"), true);
  assert.equal(canSpendGoogleQuery(99, "new"), true);
  assert.equal(canSpendGoogleQuery(100, "new"), false);
  // Le quota Google repart à minuit heure du Pacifique (9 h à Paris en été).
  assert.equal(googleQuotaDay(new Date("2026-10-16T06:59:00Z")), "2026-10-15");
  assert.equal(googleQuotaDay(new Date("2026-10-16T07:01:00Z")), "2026-10-16");
});

