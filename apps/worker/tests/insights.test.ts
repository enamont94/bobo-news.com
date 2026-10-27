import assert from "node:assert/strict";
import test from "node:test";
import { parseInsightsResponse, ruleBasedInsights, validateAction, type Metrics } from "../src/insights";

const metrics = {
  periodDays: 30,
  generatedAt: "",
  kpis: {
    pageViews: { value: 1200, previous: 1000 }, sessions: { value: 400, previous: 380 }, visitors: { value: 300, previous: 290 },
    articlesPublished: { value: 60, previous: 55 }, viewsPerArticle: { value: 20, previous: 18 }, podcastPlays: { value: 4, previous: null },
  },
  daily: [],
  topArticles: [{ slug: "marine-le-pen-11696", title: "Marine Le Pen", views: 90, category: "politique" }],
  categories: [
    { category: "sport", label: "Sport", articles: 5, views: 400, viewsPerArticle: 80 },
    { category: "science", label: "Science", articles: 0, views: 0, viewsPerArticle: 0 },
  ],
  sources: [], devices: [], readyDrafts: 0, writers: [],
} as unknown as Metrics;

test("seules les actions de la liste, avec des paramètres réels, sont gardées", () => {
  assert.equal(validateAction({ type: "delete_all_articles" }, metrics), null);
  assert.equal(validateAction({ type: "generate_article", category: "météo" }, metrics), null);
  assert.deepEqual(validateAction({ type: "generate_article", category: "Sport" }, metrics), { type: "generate_article", category: "sport" });
  assert.equal(validateAction({ type: "update_article_seo", slug: "article-inconnu", seoTitle: "x".repeat(40), seoDescription: "y".repeat(100) }, metrics), null);
  assert.equal(validateAction({ type: "update_article_seo", slug: "marine-le-pen-11696", seoTitle: "court", seoDescription: "y".repeat(100) }, metrics), null);
  assert.ok(validateAction({ type: "update_article_seo", slug: "marine-le-pen-11696", seoTitle: "Marine Le Pen veut un gouvernement d’union nationale", seoDescription: "y".repeat(100) }, metrics));
  assert.equal(validateAction({ type: "publish_ready_drafts" }, metrics), null, "aucun brouillon prêt");
});

test("réponse de l'IA : JSON extrait, action invalide transformée en conseil", () => {
  const text = 'Voici :\n{"summary":"Bonne période.","highlights":["+20 % de vues"],"recommendations":[{"title":"Écrire sur le sport","rationale":"80 vues par article","impact":"fort","action":{"type":"generate_article","category":"sport"}},{"title":"Supprimer tout","rationale":"x","action":{"type":"drop"}}]}';
  const parsed = parseInsightsResponse(text, metrics)!;
  assert.equal(parsed.recommendations.length, 2);
  assert.deepEqual(parsed.recommendations[0].action, { type: "generate_article", category: "sport" });
  assert.equal(parsed.recommendations[1].action, null);
  assert.equal(parseInsightsResponse("pas de json", metrics), null);
});

test("secours sans IA : recommandations calculées sur les chiffres", () => {
  const result = ruleBasedInsights(metrics);
  assert.match(result.summary, /\+20 %/);
  assert.ok(result.recommendations.some((item) => item.action?.type === "generate_article" && item.action.category === "sport"));
  assert.ok(result.recommendations.some((item) => item.action?.type === "generate_article" && item.action.category === "science"));
});
