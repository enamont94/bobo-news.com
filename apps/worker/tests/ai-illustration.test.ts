import assert from "node:assert/strict";
import test from "node:test";
import { aiIllustrationPrompt, aiIllustrationRefusal } from "../src/media/ai-illustration";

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

test("illustration IA : description sans personne, texte ni logo", () => {
  const prompt = aiIllustrationPrompt({ title: "Neige industrielle", image_prompt: "Ville industrielle sous la neige" });
  assert.match(prompt, /^Ville industrielle sous la neige/);
  assert.match(prompt, /no identifiable people/);
  assert.match(prompt, /no text/);
  assert.match(prompt, /no logos/);
});
