import assert from "node:assert/strict";
import test from "node:test";
import { inspectEditorialQuality } from "../src/content/editorial-quality";

const intro = "Le conseil municipal a présenté jeudi un calendrier détaillé pour la rénovation de plusieurs écoles. Le document précise les étapes prévues et les établissements concernés.";
const facts = "Le chantier doit commencer pendant les vacances scolaires, selon le calendrier présenté par la mairie. Les travaux concernent les toitures, les salles de classe et certains équipements électriques.";
const context = "Cette opération fait suite au diagnostic des bâtiments réalisé l'an dernier. Les élus doivent encore examiner les propositions financières avant le lancement des premiers marchés publics.";
const base = {
  title: "La mairie présente un calendrier pour rénover les écoles",
  slug: "mairie-calendrier-renovation-ecoles",
  excerpt: "La mairie a présenté un calendrier de rénovation des écoles. Les élus doivent encore examiner les propositions financières.",
  category: "france",
  content: `${intro}\n\n## Calendrier des travaux\n\n${facts}\n\n## Financement et contexte\n\n${context}`,
  sourceUrls: ["https://mairie.example/annonce", "https://journal.example/article"],
  minimumLength: 300,
};

test("autorise un article sans photo lorsque structure et sources sont conformes", () => {
  const report = inspectEditorialQuality(base);
  assert.deepEqual(report, { status: "publish_allowed", reasons: [] });
});

test("bloque les titres et paragraphes dupliqués sans effacer le texte", () => {
  const content = `${base.content}\n\n## Calendrier des travaux\n\n${facts}`;
  const report = inspectEditorialQuality({ ...base, content });
  assert.equal(report.status, "automatic_correction_required");
  assert.ok(report.reasons.includes("duplicate_heading"));
  assert.ok(report.reasons.includes("duplicate_paragraph"));
  assert.ok(content.endsWith(facts));
});

test("une arrestation et des sources non indépendantes exigent une validation humaine", () => {
  const report = inspectEditorialQuality({ ...base, title: "Arrestation d'un commandant après une enquête en Côte d'Ivoire", sourceUrls: ["https://journal.example/a", "https://journal.example/b"] });
  assert.equal(report.status, "human_review_required");
  assert.ok(report.reasons.includes("sensitive_facts_require_review"));
  assert.ok(report.reasons.includes("source_independence_unverified"));
});

test("une image d'origine ou de droits inconnus n'est pas autorisée", () => {
  const report = inspectEditorialQuality({ ...base, imageUrl: "https://cdn.example/logo.png", imageAlt: "Logo", imageSource: "RSS", imageKind: "source" });
  assert.equal(report.status, "human_review_required");
  assert.ok(report.reasons.includes("image_rights_unverified"));
});

test("signale deux conclusions dans un ancien article sans les réécrire", () => {
  const ending = "L'enquête reste ouverte et les autorités n'ont pas communiqué d'autres éléments vérifiables à ce stade.";
  const content = `${base.content}\n\n## Conclusion\n\n${ending}\n\n## Conclusion\n\n${ending}`;
  const report = inspectEditorialQuality({ ...base, content });
  assert.ok(report.reasons.includes("duplicate_conclusion"));
  assert.ok(report.reasons.includes("duplicate_paragraph"));
  assert.equal(content.match(/## Conclusion/g)?.length, 2);
});

test("signale une arrestation classée dans la rubrique science", () => {
  const report = inspectEditorialQuality({ ...base,
    title: "Arrestation d'un commandant après une enquête en Côte d'Ivoire",
    category: "science" });
  assert.ok(report.reasons.includes("category_topic_mismatch"));
  assert.equal(report.status, "human_review_required");
});
