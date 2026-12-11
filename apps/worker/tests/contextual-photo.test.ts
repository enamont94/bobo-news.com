import assert from "node:assert/strict";
import test from "node:test";
import { contextualPages, countriesIn, isContextualPhotoFile, nationalTeamPages, rotationIndex } from "../src/media/contextual-photo";

test("sélections nationales citées dans un article de football", () => {
  const article = { title: "Mondial 2026 : l'Angleterre affronte l'Argentine en quart de finale", excerpt: "", tags: "football", category: "Sport" };
  assert.deepEqual(nationalTeamPages(article).map((item) => item.page), ["Équipe d'Angleterre de football", "Équipe d'Argentine de football"]);
  assert.deepEqual(nationalTeamPages({ title: "La Chine et l'Argentine signent un accord commercial", category: "International" }), []);
});

test("contexte : sujet, capitale, rubrique", () => {
  const pages = contextualPages({ title: "Procès des assistants : la cour d'appel rend sa décision", excerpt: "", category: "Politique" });
  assert.equal(pages[0], "Palais de justice de Paris");
  assert.ok(pages.includes("Palais Bourbon"));
  const china = contextualPages({ title: "Pékin durcit le ton face à Taïwan", excerpt: "La Chine multiplie les manœuvres.", category: "International" });
  assert.ok(china.includes("Pékin") && china.includes("Taipei"));
  assert.deepEqual(countriesIn({ title: "Le Cap-Vert fait trembler l'Argentine" }).map((country) => country.capital), ["Praia", "Buenos Aires"]);
  assert.equal(contextualPages({ title: "Un sujet sans indice", category: "Culture" })[0], "Musée du Louvre");
  // « euro » monnaie : pas de stade.
  assert.ok(!contextualPages({ title: "L'euro recule face au dollar", category: "International" }).includes("Stade de France"));
});

test("fichiers retenus : photos, pas de cartes, logos ni portraits", () => {
  assert.equal(isContextualPhotoFile("Palais Bourbon, Paris 7e 140.jpg"), true);
  assert.equal(isContextualPhotoFile("France location map.jpg"), false);
  assert.equal(isContextualPhotoFile("Logo Assemblée.jpg"), false);
  assert.equal(isContextualPhotoFile("Drapeau.svg"), false);
  assert.equal(isContextualPhotoFile("Portrait of Louis XIV.jpg"), false);
  assert.ok(rotationIndex("article-1", 5) >= 0 && rotationIndex("article-1", 5) < 5);
});

test("photo de contexte : le nom du fichier cite le lieu", async () => {
  const { fileNamesPlace } = await import("../src/media/photo-retrofit");
  assert.equal(fileNamesPlace("Bamako ville vue du fleuve.jpg", "Bamako"), true);
  assert.equal(fileNamesPlace("Aya Nakamura 2024.jpg", "Bamako"), false);
  assert.equal(fileNamesPlace("Stade de France 2.jpg", "Stade de France"), true);
  assert.equal(fileNamesPlace("Hemicycle Assemblee.jpg", "Palais Bourbon"), false);
});
