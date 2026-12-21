import assert from "node:assert/strict";
import test from "node:test";
import { diplomaticScene, aiIllustrationPrompt, cleanScene, aiIllustrationRefusal } from "../src/media/ai-illustration";

test("illustration IA : sujets abstraits acceptés, personnes, événements et drames refusés", () => {
  // Titres réels du 08 au 12/12 publiés avec le fond bleu.
  const accepted = [
    ["Neige industrielle : quand la pollution de l'air fait tomber des flocons", "France"],
    ["IA : prédire les métiers de demain est impossible, et c'est une bonne nouvelle", "Tech"],
    ["En Suisse, la chaleur des data centers chauffe des logements", "France"],
    ["Les aides sociales et la fiscalité ont épargné 4 millions de personnes de la pauvreté", "France"],
  ];
  for (const [title, category] of accepted) assert.equal(aiIllustrationRefusal({ title, category }), null, title);
  const refused: Array<[string, string, RegExp]> = [
    ["Lyon concède le nul 2-2 contre l'Union Saint-Gilloise en Ligue Europa", "Sport", /SPORT/],
    ["Didier Deschamps revient sur son rôle d'acteur dans la publicité Burger King", "Culture", /PERSONNE|PERSON/],
    ["Décès de Ginette Kolinka : un siècle de mémoire s'éteint", "France", /SENSIBLE/],
    ["Haïti : la commune de Carrefour ravagée par des affrontements meurtriers", "International", /SENSIBLE/],
    ["Manifestations en France pour « débrancher CNews »", "France", /SENSIBLE/],
    ["Colombie : un drone s'écrase près de l'hélicoptère présidentiel", "International", /SENSIBLE/],
    ["Amazon parie sur la fusée Terran R pour ses satellites", "Tech", /PRODUIT/],
  ];
  for (const [title, category, reason] of refused) assert.match(aiIllustrationRefusal({ title, category }) ?? "accepté", reason, title);
});

test("illustration IA : scène d'objets uniquement, jamais de personne", () => {
  assert.equal(cleanScene("A lone lottery ticket vending machine stands in front of a small stone building."), "A lone lottery ticket vending machine stands in front of a small stone building.");
  assert.equal(cleanScene("A smiling player holding a winning lottery ticket."), null);
  assert.equal(cleanScene("Two hands hold a ticket."), null);
  assert.equal(cleanScene("ok"), null);
  assert.match(aiIllustrationPrompt("A research station in the snow."), /^A research station in the snow\. .*empty of people/);
});

test("diplomatie bilatérale : deux pays explicites uniquement", () => {
  const title = "Israël nomme son premier ambassadeur au Maroc, six ans après la normalisation";
  assert.match(diplomaticScene(title) ?? "", /Morocco.*Israel|Israel.*Morocco/);
  assert.equal(aiIllustrationRefusal({ title }), null);
  assert.match(diplomaticScene("Accord bilatéral entre la France et les États-Unis") ?? "", /United States/);
  assert.equal(diplomaticScene("Maroc et Israël en finale"), null);
  assert.equal(diplomaticScene("Diplomatie entre le Maroc, la France et Israël"), null);
  assert.equal(diplomaticScene("Le Maroc rappelle son ambassadeur"), null);
  assert.equal(aiIllustrationRefusal({ title, category: "Sport" }), "RUBRIQUE_SPORT");
  assert.match(aiIllustrationRefusal({ title: title + " en pleine guerre" }) ?? "", /SENSIBLE/);
});
