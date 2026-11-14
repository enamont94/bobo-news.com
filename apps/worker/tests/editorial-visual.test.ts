import test from "node:test";
import assert from "node:assert/strict";
import { buildEditorialSvg, wrapTitle } from "../src/media/editorial-visual";

test("visuel éditorial : SVG 1200×675, titre échappé, aucune image externe", () => {
  const svg = buildEditorialSvg({ title: 'Prix <de> l\'énergie & "factures" : ce qui change', category: "france" });
  assert.match(svg, /width="1200" height="675"/);
  assert.match(svg, /&lt;de&gt;/);
  assert.match(svg, /&amp;/);
  assert.doesNotMatch(svg, /<image|href=|<script/);
  assert.match(svg, /Illustration éditoriale/);
  assert.match(svg, /FRANCE/);
});

test("titre long coupé en 4 lignes maximum avec ellipse", () => {
  const lines = wrapTitle("un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit", 20);
  assert.equal(lines.length, 4);
  assert.ok(lines[3].endsWith("…"));
});
