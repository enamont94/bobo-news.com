import assert from "node:assert/strict";
import test from "node:test";
import { normalizeStructuredArticleResponse, truncateAtSentence } from "../src/content/structured-content";

const fallback = {
  title: "Starship prépare un nouveau vol d’essai",
  excerpt: "Le prochain vol de Starship doit tester plusieurs fonctions essentielles du lanceur lourd et apporter de nouveaux éléments au programme spatial.",
  content: "",
};

test("normalise une réponse JSON structurée sans Markdown brut ni doublon", () => {
  const result = normalizeStructuredArticleResponse(JSON.stringify({
    title: fallback.title,
    excerpt: fallback.excerpt,
    introduction: "Le prochain vol de Starship doit permettre de vérifier plusieurs fonctions essentielles du lanceur lourd.",
    sections: [
      { heading: "Un test important", content: "La mission doit évaluer le comportement du véhicule et les opérations prévues autour du lancement." },
      { heading: "Les prochaines étapes", content: "Les résultats obtenus orienteront les essais suivants et la préparation des futures missions." },
    ],
    keyTakeaways: [
      "La mission doit évaluer plusieurs fonctions essentielles du lanceur lourd.",
      "Les résultats permettront d’orienter les essais suivants du programme.",
      "Le calendrier des prochaines étapes dépendra des données recueillies.",
    ],
    conclusion: "Les résultats du vol fourniront un nouvel état des lieux du programme.",
  }), fallback);

  assert.ok(result);
  assert.equal(result.data.sections.length, 2);
  assert.equal(result.data.keyTakeaways.length, 3);
  assert.ok(!result.content.includes("###"));
  assert.ok(!result.data.keyTakeaways.some((item) => item.includes(fallback.title)));
  assert.ok(result.sectionsJson.includes('"sections"'));
});

test("répare un contenu legacy contenant un heading Markdown", () => {
  const raw = `À retenir\n### Introduction\nLe secteur spatial prépare une nouvelle étape avec le prochain vol d’essai de Starship.\n\n### Le test à venir\nLa mission doit évaluer le véhicule et plusieurs opérations essentielles pour la suite du programme. Les ingénieurs suivront aussi les données de vol et les opérations au sol.\n\n### Les prochaines étapes\nLes données recueillies permettront de préparer les essais suivants et d’affiner le calendrier de SpaceX. Les résultats seront étudiés avant toute nouvelle mission.`;
  const result = normalizeStructuredArticleResponse(raw, fallback);

  assert.ok(result);
  assert.ok(result.data.introduction.length > 0);
  assert.ok(result.data.sections.length >= 2);
  assert.ok(result.data.sections.every((section) => !section.content.startsWith("###")));
  assert.ok(!result.data.keyTakeaways.some((item) => item.includes("À retenir")));
});

test("ne coupe pas un résumé au milieu d’un mot", () => {
  const result = truncateAtSentence("Une phrase complète qui doit rester lisible. Une seconde phrase qui ne doit pas être coupée.", 62);
  assert.ok(!result.endsWith("lisa"));
  assert.ok(!result.endsWith("cou"));
});

test("refuse une conclusion présente dans deux champs", () => {
  const result = normalizeStructuredArticleResponse(JSON.stringify({
    title: fallback.title,
    excerpt: fallback.excerpt,
    introduction: "Le prochain vol doit permettre de vérifier plusieurs fonctions du lanceur lourd.",
    sections: [
      { heading: "Les faits", content: "Le calendrier des essais reste à confirmer et plusieurs fonctions doivent être évaluées." },
      { heading: "Conclusion", content: "Les données du vol permettront de préparer la suite du programme spatial." },
    ],
    keyTakeaways: [
      "La mission doit évaluer plusieurs fonctions essentielles du lanceur lourd.",
      "Les résultats permettront de préparer les prochains essais du programme.",
      "Le calendrier définitif dépendra des données recueillies pendant le vol.",
    ],
    conclusion: "Les données du vol permettront de préparer la suite du programme spatial.",
  }), fallback);
  assert.equal(result, null);
});
