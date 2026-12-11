import test from "node:test";
import assert from "node:assert/strict";
import { articleTerms, entityCandidates, entityMatchesTopPage, isNamedEntityDescription, licenseLabel, pageMatchesArticle, photoScore, verifiedRights } from "../src/media/photo-retrofit";
import { hasReusableLicense } from "../src/media/photo-rights";

test("entités : noms propres du titre avant les mots-clés", () => {
  const entities = entityCandidates({ title: "Après la défaite, Emmanuel Macron reçoit Olaf Scholz à l'Élysée", excerpt: "Le président français", tags: "diplomatie,allemagne" });
  assert.equal(entities[0], "Emmanuel Macron");
  assert.ok(entities.includes("Olaf Scholz"));
  assert.ok(entities.includes("Élysée"));
  assert.ok(!entities.includes("Après"));
  assert.ok(!entities.includes("Le"));
});

test("entités : départements composés et sigles", () => {
  const entities = entityCandidates({ title: "Incendie massif dans les Pyrénées-Orientales : 12 000 évacués", tags: "incendie,pyrénées-orientales" });
  assert.ok(entities.includes("Pyrénées-Orientales"));
  const sigles = entityCandidates({ title: "L'OTAN renforce son flanc est" });
  assert.ok(sigles.includes("OTAN"));
});

test("page Wikipédia retenue seulement si son nom figure dans l'article", () => {
  const text = "Incendie massif dans les Pyrénées-Orientales : 12 000 évacués";
  assert.equal(pageMatchesArticle("Pyrénées-Orientales", text), true);
  assert.equal(pageMatchesArticle("Pyrénées-Atlantiques", text), false);
  assert.equal(pageMatchesArticle("Emmanuel Macron", "Macron reçoit le chancelier"), false);
  assert.equal(pageMatchesArticle("Emmanuel Macron", "Emmanuel Macron reçoit le chancelier"), true);
  assert.equal(pageMatchesArticle("Paris (France)", "Grève des transports à Paris"), true);
});

test("droits : licences commerciales vérifiées, NC/ND et Google refusés", () => {
  const page = "https://commons.wikimedia.org/wiki/File:X.jpg";
  assert.equal(verifiedRights({ original_provider: "wikimedia-commons", credit: "Jeff Gogarty / Wikimedia Commons (CC BY-SA 4.0)", copyright_notice: "CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0" }, page).verified, true);
  assert.equal(verifiedRights({ original_provider: "openverse", credit: "jean louis mazieres (by-nc-sa)", copyright_notice: "by-nc-sa | https://creativecommons.org/licenses/by-nc-sa/2.0/ | https://www.flickr.com/photos/x/1" }).verified, false);
  assert.equal(verifiedRights({ original_provider: "openverse", credit: "dalbera (by)", copyright_notice: "by | https://creativecommons.org/licenses/by/2.0/ | https://www.flickr.com/photos/dalbera/1" }).verified, true);
  assert.equal(verifiedRights({ original_provider: "serper", credit: "L'Opinion Indépendante", copyright_notice: "Google Images — droits non vérifiés" }).verified, false);
  assert.equal(verifiedRights({ original_provider: "article-source", credit: "Photo DR", copyright_notice: null }).verified, false);
  assert.equal(verifiedRights({ original_provider: "bobo-editorial" }).verified, true);
  assert.equal(verifiedRights(null).verified, false);
});

test("licence Commons sans barre finale et CC BY 2.5 acceptées", () => {
  const base = { provider: "wikimedia-commons" as const, creator: "Auteur", sourcePageUrl: "https://commons.wikimedia.org/wiki/File:X.jpg" };
  assert.equal(hasReusableLicense({ ...base, license: "cc-by-sa-3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" }), true);
  assert.equal(hasReusableLicense({ ...base, license: "cc-by-2.5", licenseUrl: "http://creativecommons.org/licenses/by/2.5" }), true);
  assert.equal(hasReusableLicense({ ...base, license: "cc-by-sa-3.0-de", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/de/" }), false);
  assert.equal(hasReusableLicense({ ...base, license: "public-domain", licenseUrl: "" }), false);
});

test("score photo", () => {
  assert.equal(photoScore({ hasPhoto: false, relevance: 3, rightsVerified: true, hd: true }), 0);
  assert.equal(photoScore({ hasPhoto: true, broken: true, relevance: 3, rightsVerified: true, hd: true }), 0);
  assert.equal(photoScore({ hasPhoto: true, relevance: 0, rightsVerified: false, hd: true }), 20);
  assert.equal(photoScore({ hasPhoto: true, relevance: 2, rightsVerified: true, hd: true }), 80);
  assert.equal(photoScore({ hasPhoto: true, relevance: 1, entityMatch: true, rightsVerified: true, hd: true }), 100);
  assert.equal(photoScore({ hasPhoto: true, relevance: 3, rightsVerified: true, hd: true, duplicate: true }), 80);
});

test("termes et libellés", () => {
  assert.deepEqual(articleTerms({ title: "Le PSG bat Marseille au Parc des Princes", tags: "football" }), ["marseille", "parc", "princes", "football"]);
  assert.equal(licenseLabel("cc-by-sa-4.0"), "CC BY-SA 4.0");
  assert.equal(licenseLabel("by"), "CC BY");
  assert.equal(licenseLabel("cc0"), "CC0");
});

test("nom cité seul et premier résultat Wikipédia", () => {
  assert.equal(entityMatchesTopPage("Macron", "Emmanuel Macron"), true);
  assert.equal(entityMatchesTopPage("Le Pen", "Marine Le Pen"), true);
  assert.equal(entityMatchesTopPage("Macron", "Brigitte Macron et la politique française contemporaine"), false);
  assert.equal(entityMatchesTopPage("PSG", "Paris Saint-Germain"), false);
});

test("description Wikidata : entités nommées seulement", () => {
  assert.equal(isNamedEntityDescription("président de la République française depuis 2017"), true);
  assert.equal(isNamedEntityDescription("commune française du département des Pyrénées-Orientales"), true);
  assert.equal(isNamedEntityDescription("homme politique britannique"), true);
  assert.equal(isNamedEntityDescription("mélange de gaz constituant l'atmosphère terrestre"), false);
  assert.equal(isNamedEntityDescription("page d'homonymie d'un projet Wikimédia"), false);
  assert.equal(isNamedEntityDescription(undefined), false);
});

test("mot en début de phrase : nom commun ignoré", () => {
  assert.ok(!entityCandidates({ title: "Défense aérienne : les États-Unis ouvrent la voie" }).includes("Défense"));
  assert.ok(entityCandidates({ title: "Défense aérienne : les États-Unis ouvrent la voie" }).includes("États-Unis"));
  assert.ok(!entityCandidates({ title: "Adaptation urbaine : Comment la ville de Niort fait face" }).includes("Adaptation"));
  assert.ok(entityCandidates({ title: "Adaptation urbaine : Comment la ville de Niort fait face" }).includes("Niort"));
  assert.ok(entityCandidates({ title: "Marseille : la colère des opposants" }).includes("Marseille"));
  assert.ok(entityCandidates({ title: "Aigues-Mortes : la récolte de la fleur de sel" }).includes("Aigues-Mortes"));
  assert.ok(entityCandidates({ title: "Tour de France 2026 : Pedersen gagne" }).includes("Tour de France 2026"));
});

test("entité citée comme nom propre dans le titre ou le chapô", async () => {
  const { properNounMatch } = await import("../src/media/photo-retrofit");
  const cv = { title: "Mondial 2026 : le Cap-Vert frôle l'exploit en faisant trembler l'Argentine", excerpt: "Le Cap-Vert a bousculé l'Argentine de Lionel Messi lors d'un match épique." };
  assert.equal(properNounMatch("Lionel Messi", cv), true);
  const ac = { title: "À peine sorti, le dernier Assassin’s Creed est déjà ciblé sur Steam", excerpt: "Les joueurs pointent une monétisation intrusive dans ce gaming." };
  assert.equal(properNounMatch("Gaming (Autriche)", ac), false);
  assert.equal(properNounMatch("Steam", ac), true);
  const ld = { title: "Pétition contre la présomption de légitime défense des policiers", excerpt: "" };
  assert.equal(properNounMatch("Légitime défense", ld), false);
  assert.equal(properNounMatch("Gavarnie", { title: "Tour de France : l'étape Pau-Gavarnie-Gèdre", excerpt: "" }), true);
});
