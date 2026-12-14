import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORY_REGISTRY, CATEGORY_IDS, classifyArticle, coverageReport, migrateCategory, resolveCategory, LEGACY_SLUG_REDIRECTS } from "../src/index";

test("registre : 15 catégories uniques, slugs conformes, ordre unique", () => {
  assert.equal(CATEGORY_REGISTRY.length, 15);
  assert.equal(new Set(CATEGORY_IDS).size, 15);
  assert.equal(new Set(CATEGORY_REGISTRY.map((c) => c.order)).size, 15);
  for (const c of CATEGORY_REGISTRY) {
    assert.match(c.slug, /^[a-z]+(-[a-z]+)*$/);
    assert.equal(c.id, c.slug);
    assert.ok(c.hashtags.length > 0 && c.color.startsWith("#"));
    assert.equal(new Set(c.subcategories.map((s) => s.id)).size, c.subcategories.length);
  }
  // Aucun alias partagé entre deux catégories (sinon résolution ambiguë).
  const seen = new Map<string, string>();
  for (const c of CATEGORY_REGISTRY) for (const a of c.aliases) {
    assert.ok(!seen.has(a), `alias ${a} partagé ${seen.get(a)}/${c.id}`);
    seen.set(a, c.id);
  }
});

test("résolution des valeurs héritées", () => {
  assert.equal(resolveCategory("Tech"), "technologie");
  assert.equal(resolveCategory("tech"), "technologie");
  assert.equal(resolveCategory("Économie"), "economie");
  assert.equal(resolveCategory("ECONOMIE"), "economie");
  assert.equal(resolveCategory("International"), "international");
  assert.equal(resolveCategory("Faits divers"), "faits-divers");
  assert.equal(resolveCategory("Santé"), "sante");
  assert.equal(resolveCategory("n'importe quoi"), null);
  assert.equal(LEGACY_SLUG_REDIRECTS.tech, "technologie");
});

const cases: Array<[string, string, string, string?]> = [
  ["Le PSG remporte un match", "Le PSG s'impose 3-1 face à Lens en Ligue 1 au Parc des Princes.", "sport", "football"],
  ["Réforme des retraites : le gouvernement présente son projet", "Le Premier ministre défend devant l'Assemblée nationale le report de l'âge légal de départ en France.", "politique"],
  ["Apple publie des résultats financiers record", "Le groupe annonce un chiffre d'affaires trimestriel en hausse et un bénéfice net record.", "economie", "entreprises"],
  ["OpenAI dévoile une nouvelle version de ChatGPT", "Le nouveau modèle d'intelligence artificielle d'OpenAI améliore le raisonnement.", "technologie", "intelligence-artificielle"],
  ["Ce soir à la télé : trois films à ne pas manquer", "TF1, France 2 et M6 diffusent ce soir trois films. Programme télé de la soirée.", "divertissement", "television"],
  ["Gambie : scrutin présidentiel achevé, le dépouillement engagé", "Les électeurs gambiens ont voté pour l'élection présidentielle au Gambie.", "international"],
  ["Inde : une série de mesures contre la pollution de l'air", "New Delhi multiplie les restrictions face à la pollution.", "environnement"],
  ["Un séisme de magnitude 7 frappe le Japon", "Un violent tremblement de terre a secoué le nord du Japon, faisant plusieurs victimes.", "international"],
];
for (const [title, excerpt, cat, sub] of cases) {
  test(`classification : ${title}`, () => {
    const c = classifyArticle({ title, excerpt });
    assert.equal(c.category, cat, c.reason);
    if (sub) assert.ok(c.subcategories.includes(sub), `${sub} ∉ ${c.subcategories}`);
    assert.ok(c.reason.length > 0);
  });
}

test("la localisation est une métadonnée, pas la catégorie", () => {
  const c = classifyArticle({ title: "Un séisme de magnitude 7 frappe le Japon", excerpt: "Tremblement de terre au Japon." });
  assert.ok(c.countries.includes("Japon"));
  const r = classifyArticle({ title: "Réforme des retraites : le gouvernement présente son projet", excerpt: "Le Premier ministre défend le texte à l'Assemblée nationale." });
  assert.equal(r.category, "politique");
  assert.ok(r.topics.includes("Retraites"), r.topics.join(","));
});

test("faible signal → validation humaine", () => {
  const c = classifyArticle({ title: "Une journée particulière", excerpt: "Récit." });
  assert.equal(c.review, true);
});

test("migration : renommage, conservation, reclassement net, inconnu", () => {
  assert.equal(migrateCategory({ id: "1", legacy: "Tech", title: "Une faille de cybersécurité chez un opérateur", excerpt: "Une cyberattaque par rançongiciel." }).category, "technologie");
  assert.equal(migrateCategory({ id: "2", legacy: "Sport", title: "Le PSG gagne", excerpt: "Ligue 1" }).action, "rename");
  const r = migrateCategory({ id: "3", legacy: "Science", title: "Un nouveau médicament contre le cancer autorisé par l'ANSM", excerpt: "Les patients atteints de cancer pourront bénéficier de ce traitement à l'hôpital." });
  assert.equal(r.category, "sante");
  assert.equal(r.action, "reclassify");
  assert.equal(migrateCategory({ id: "4", legacy: "Sport", title: "Coupe du monde : les Bleus qualifiés", excerpt: "football" }).category, "sport");
  const u = migrateCategory({ id: "5", legacy: "bidule", title: "Le PSG gagne en Ligue 1", excerpt: "" });
  assert.equal(u.action, "assign");
  assert.equal(u.review, true);
});

test("couverture : jamais de priorité sans actualité, surreprésentation signalée", () => {
  const r = coverageReport({ hour: 18, published: { sport: 12, economie: 0, sante: 0 }, candidates: { economie: 3, sante: 0 }, targets: { sport: 2, economie: 2, sante: 2 } });
  const row = (id: string) => r.rows.find((x) => x.category === id)!;
  assert.equal(row("sante").status, "no_news");
  assert.equal(row("economie").status, "late");
  assert.equal(row("sport").status, "over");
  assert.ok(r.priorities.includes("economie"));
  assert.ok(!r.priorities.includes("sante"));
  const red = coverageReport({ hour: 10, published: {}, candidates: {}, titles: [{ category: "sport", title: "Le PSG bat Lens en Ligue 1" }, { category: "sport", title: "Ligue 1 : le PSG bat Lens" }] });
  assert.equal(red.redundant.length, 1);
});
