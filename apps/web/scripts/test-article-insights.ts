import assert from "node:assert/strict";
import { extractArticleInsights, extractArticleTimeline, extractArticleTakeaway } from "../src/lib/article-insights";
import type { Article } from "../src/lib/types";

const article = { id: "insight-test", title: "Incendie maitrise a Rennes", slug: "incendie-rennes", excerpt: "Les secours sont intervenus rapidement.", content: "A 04 h 24, l'alerte est donnee. A 04 h 45, 20 pompiers et 8 engins arrivent sur place. Le feu a touche 200 m2.", category: "france", readingTime: 1, status: "published", sections: { facts: ["20 pompiers mobilises", "200 m2 touches"] } } as Article;
const facts = extractArticleInsights(article);
assert.ok(facts.some((fact) => fact.label === "Heure"));
assert.ok(facts.some((fact) => fact.label === "Surface"));
assert.equal(extractArticleTimeline(article).length, 2);
assert.equal(extractArticleTakeaway(article).length, 2);
console.log("Article insight tests passed.");
