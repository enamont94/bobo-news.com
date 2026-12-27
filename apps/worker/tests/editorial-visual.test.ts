import test from "node:test";
import assert from "node:assert/strict";
import { buildEditorialSvg, editorialTheme, wrapTitle } from "../src/media/editorial-visual";

test("illustration éditoriale : SVG 1200×675, sans titre affiché, aucune image externe", () => {
  const svg = buildEditorialSvg({ title: 'Prix <de> l\'énergie & "factures" : ce qui change', category: "france" });
  assert.match(svg, /width="1200" height="675"/);
  // Le titre n'est que dans la description accessible (échappé), jamais dessiné.
  assert.match(svg, /aria-label="[^"]*&lt;de&gt;/);
  assert.doesNotMatch(svg, /<text[^>]*>[^<]*factures/);
  // Jamais le fond bleu générique d'avant.
  assert.doesNotMatch(svg, /#0b2f8a/);
  assert.doesNotMatch(svg, /<script|href="(?!data:image\/png;base64,)/);
  assert.match(svg, /Illustration éditoriale/);
  // Aucun pictogramme : du texte, des aplats et la signature, rien de dessiné.
  assert.doesNotMatch(svg.replace(/<pattern[\s\S]*?<\/pattern>/, ""), /<(path|circle|ellipse|polygon|line)\b/);
  // Signature : logo en haut à gauche, pastille de rubrique en haut à droite (images embarquées).
  assert.equal((svg.match(/<image /g) ?? []).length, 2);
  assert.match(svg, /<image x="26" y="30"/);
  assert.match(svg, /aria-label="Bobo-News\.com · France :/);
});

test("titre long coupé en 4 lignes maximum avec ellipse", () => {
  const lines = wrapTitle("un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit", 20);
  assert.equal(lines.length, 4);
  assert.ok(lines[3].endsWith("…"));
});

test("thème de l'illustration tiré du sujet, puis de la rubrique", () => {
  assert.equal(editorialTheme({ title: "Coupe du monde : les Bleus battent le Maroc", category: "sport" }).id, "football");
  assert.equal(editorialTheme({ title: "Marine Le Pen jugée en appel : le tribunal rendra sa décision", category: "politique" }).id, "justice");
  assert.equal(editorialTheme({ title: "Présidentielle 2027 : un nouveau sondage", category: "politique" }).id, "election");
  assert.equal(editorialTheme({ title: "Ebola : l'épidémie progresse en RDC", category: "international" }).id, "sante");
  assert.equal(editorialTheme({ title: "Canicule : un plan inédit activé", category: "france" }).id, "climat");
  assert.equal(editorialTheme({ title: "SK hynix lève 26 milliards pour ses puces d'IA", category: "tech" }).id, "ia");
  // Aucun mot du thème : nom de la rubrique.
  assert.equal(editorialTheme({ title: "Portrait d'une figure méconnue", category: "culture" }).id, "culture");
  assert.equal(editorialTheme({ title: "Il a dit oui", category: null }).id, "actualite");
});

test("chaque rubrique a sa couleur, logo et rubrique toujours présents", () => {
  const sport = buildEditorialSvg({ title: "Tour de France : la 7e étape", category: "sport" });
  const tech = buildEditorialSvg({ title: "Une nouvelle console", category: "tech" });
  assert.match(sport, /#14532d/);
  assert.match(tech, /#33175a/);
  assert.match(sport, />Cyclisme</);
  for (const svg of [sport, tech]) assert.equal((svg.match(/<image /g) ?? []).length, 2);
});
