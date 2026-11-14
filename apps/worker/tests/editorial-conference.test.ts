import test from "node:test";
import assert from "node:assert/strict";
import { buildConference, detectFormat, findDuplicate, isSensitive, sourcingLevel, titleSimilarity, MAX_PER_CATEGORY } from "../src/content/editorial-conference";

const now = Date.parse("2026-11-14T10:00:00Z");
const c = (id: number, title: string, category = "france", domains = ["a.fr", "b.fr"]) => ({ id, title, category, sourceDomains: domains, publishedAt: "2026-11-14T09:00:00Z" });

test("formats détectés par mots-clés", () => {
  assert.equal(detectFormat("On a testé le nouveau smartphone X", "tech"), "test-produit");
  assert.equal(detectFormat("Comparatif : quel aspirateur choisir ?", "tech"), "comparatif");
  assert.equal(detectFormat("Jeu concours : des places à gagner", "culture"), "concours");
  assert.equal(detectFormat("Pourquoi les prix de l'énergie remontent", "france"), "decryptage");
  assert.equal(detectFormat("Comment fonctionne le prélèvement à la source", "france"), "pedagogique");
  assert.equal(detectFormat("Sortie du nouvel album", "culture"), "culture");
  assert.equal(detectFormat("Grève à la SNCF ce lundi", "france"), "actualite");
});

test("doublons détectés par similarité de titres", () => {
  assert.ok(titleSimilarity("Grève SNCF : trafic très perturbé lundi", "Trafic très perturbé lundi à cause de la grève SNCF") >= 0.5);
  assert.equal(findDuplicate("Le Louvre rouvre sa galerie", ["Grève SNCF lundi"]), null);
  assert.equal(findDuplicate("Assemblée : débat sur budget", ["Assemblée : débat sur retraites"]), null);
  assert.ok(findDuplicate("Grève SNCF : trafic perturbé lundi", ["Grève SNCF : trafic très perturbé lundi"]));
});

test("sujets sensibles et niveau de sourcing", () => {
  assert.equal(isSensitive("Attentat déjoué à Lyon"), true);
  assert.equal(isSensitive("Le Louvre rouvre sa galerie"), false);
  assert.equal(sourcingLevel(["www.insee.fr"]), "primaire");
  assert.equal(sourcingLevel(["a.fr", "b.fr"]), "multi-sources");
  assert.equal(sourcingLevel(["a.fr", "www.a.fr"]), "insuffisant");
});

test("tests produits, comparatifs et concours ne sont jamais rédigés automatiquement", () => {
  const plan = buildConference([c(1, "On a testé la console Y", "tech"), c(2, "Comparatif des forfaits mobiles", "tech"), c(3, "Concours : gagnez un livre", "culture")], [], { date: "2026-11-14", now });
  assert.equal(plan.subjects.length, 3);
  assert.ok(plan.subjects.every((subject) => !subject.autoWritable && subject.requiresHuman));
});

test("diversité des rubriques, doublons publiés écartés, source unique signalée", () => {
  const topics = ["budget", "retraites", "immigration", "logement", "agriculture", "défense", "école", "santé"];
  const many = topics.map((topic, index) => c(index, `Assemblée : débat sur ${topic}`, "politique"));
  const plan = buildConference([...many, c(50, "Grève SNCF : trafic perturbé lundi"), c(51, "Nouveau musée à Nantes", "culture", ["seul.fr"])], ["Grève SNCF : trafic très perturbé lundi"], { date: "2026-11-14", now });
  assert.equal(plan.byCategory.politique, MAX_PER_CATEGORY);
  assert.ok(plan.rejected.some((entry) => entry.reason.startsWith("Doublon")));
  const single = plan.subjects.find((subject) => subject.id === 51);
  assert.equal(single?.sourcing, "insuffisant");
  assert.equal(single?.autoWritable, false);
});
