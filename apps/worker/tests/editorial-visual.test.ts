import test from "node:test";
import assert from "node:assert/strict";
import { buildEditorialSvg, wrapTitle } from "../src/media/editorial-visual";

test("visuel éditorial : SVG 1200×675, titre échappé, aucune image externe", () => {
  const svg = buildEditorialSvg({ title: 'Prix <de> l\'énergie & "factures" : ce qui change', category: "france" });
  assert.match(svg, /width="1200" height="675"/);
  assert.match(svg, /&lt;de&gt;/);
  assert.match(svg, /&amp;/);
  assert.doesNotMatch(svg, /<script|href="(?!data:image\/png;base64,)/);
  assert.match(svg, /Illustration éditoriale/);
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
