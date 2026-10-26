import assert from "node:assert/strict";
import test from "node:test";
import { cleanEditorialMarkdown, isGenericHeading, splitLongParagraph } from "../src/lib/editorial-text";
import { buildArticleMarkdown } from "../src/lib/markdown";

test("intertitres scolaires retirés, texte conservé", () => {
  const md = "Attaque de l'article avec un fait précis et daté.\n\n## Contexte\n\nLe contexte remonte à 2024 et à la première décision du conseil municipal.\n\n## Une facture alourdie pour les écoles\n\nLe chauffage des écoles coûte désormais deux fois plus cher selon la mairie.\n\n## Conclusion\n\nEn conclusion, la préfecture présentera son plan en novembre.";
  const out = cleanEditorialMarkdown(md);
  assert.doesNotMatch(out, /## (Contexte|Conclusion)/);
  assert.match(out, /## Une facture alourdie pour les écoles/);
  assert.match(out, /Le contexte remonte à 2024/);
  assert.match(out, /La préfecture présentera son plan en novembre\./);
  assert.doesNotMatch(out, /En conclusion/);
});

test("bloc « À retenir » supprimé avec sa liste", () => {
  const out = cleanEditorialMarkdown("Premier paragraphe de l'article, suffisamment long pour compter.\n\n## À retenir\n\n- point un\n- point deux\n\n## Les suites judiciaires\n\nLe procès est fixé au printemps prochain devant le tribunal.");
  assert.doesNotMatch(out, /point un|À retenir/);
  assert.match(out, /## Les suites judiciaires/);
});

test("tournures automatiques retirées avec majuscule rétablie", () => {
  const out = cleanEditorialMarkdown("Le vote a eu lieu mardi. Il est important de noter que le texte doit encore passer au Sénat.");
  assert.equal(out, "Le vote a eu lieu mardi. Le texte doit encore passer au Sénat.");
});

test("pavé de texte découpé en paragraphes lisibles", () => {
  const sentence = "Le conseil municipal a adopté la délibération après un long débat entre la majorité et l'opposition.";
  const parts = splitLongParagraph(Array.from({ length: 9 }, () => sentence).join(" "));
  assert.ok(parts.length >= 2);
  assert.ok(parts.every((part) => part.length < 700));
});

test("intertitre informatif conservé, générique reconnu", () => {
  assert.equal(isGenericHeading("Les faits marquants"), true);
  assert.equal(isGenericHeading("1. Enjeux et conséquences"), true);
  assert.equal(isGenericHeading("Une rentrée sous tension à Lyon"), false);
});

test("le chapô n'est pas répété en tête du corps", () => {
  const chapo = "Les maires du département alertent sur des budgets sous tension cet hiver.";
  const out = buildArticleMarkdown({ title: "T", excerpt: chapo, content: `${chapo}\n\nLe deuxième paragraphe apporte une information nouvelle et sourcée.` });
  assert.equal(out, "Le deuxième paragraphe apporte une information nouvelle et sourcée.");
});

test("intertitres de plan composés retirés, intertitres informatifs gardés", () => {
  for (const heading of ["Introduction et Contexte", "Synthèse et Conclusion générale", "Perspectives et points à surveiller", "Contexte et perspectives", "Ce qu’il faut suivre", "Réactions des acteurs officiels et du public", "Conséquences à court et long terme"]) {
    assert.ok(isGenericHeading(heading), heading);
  }
  for (const heading of ["Une facture alourdie pour les écoles", "Le Sénat freine la réforme", "Les suites judiciaires"]) {
    assert.ok(!isGenericHeading(heading), heading);
  }
});

test("titres : typographie française", async () => {
  const { frenchTitleCase } = await import("../src/lib/editorial-text");
  assert.equal(frenchTitleCase("Rodri : Une Carrière Exemplaire"), "Rodri : une carrière exemplaire");
  assert.equal(frenchTitleCase("Incendie de la mairie de Limoges : Une mobilisation exceptionnelle"), "Incendie de la mairie de Limoges : une mobilisation exceptionnelle");
  assert.equal(frenchTitleCase("Guillaume de Tonquédec : « La maladie nous vole nos parents ! »"), "Guillaume de Tonquédec : « La maladie nous vole nos parents ! »");
  assert.equal(frenchTitleCase("Real Madrid : Vinicius absent contre le Barça"), "Real Madrid : Vinicius absent contre le Barça");
  assert.equal(frenchTitleCase("Marine Le Pen prône un gouvernement d’union nationale"), "Marine Le Pen prône un gouvernement d’union nationale");
});
