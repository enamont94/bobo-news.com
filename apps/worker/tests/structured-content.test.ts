import assert from "node:assert/strict";
import test from "node:test";
import { hasMalformedStructuredContent, normalizeStructuredArticleResponse, truncateAtSentence } from "../src/content/structured-content";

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

test("un article genere et bien structure n'est pas renvoye en reparation (intertitres ## attendus)", () => {
  const normalized = normalizeStructuredArticleResponse(JSON.stringify({
    title: "Le budget 2027 adopte en premiere lecture",
    excerpt: "Les deputes ont adopte le texte apres trois semaines de debats.",
    introduction: "Les deputes ont adopte mardi soir le projet de budget pour 2027 en premiere lecture, apres trois semaines de debats.",
    sections: [
      { heading: "Un vote serre", content: "Le texte a ete adopte avec une courte majorite, plusieurs groupes s'etant abstenus lors du scrutin solennel." },
      { heading: "Les prochaines etapes", content: "Le projet de loi part maintenant au Senat, qui doit l'examiner a partir de la semaine prochaine." },
    ],
    keyTakeaways: [
      "Le budget 2027 a ete adopte en premiere lecture par les deputes.",
      "Plusieurs groupes se sont abstenus lors du scrutin solennel.",
      "Le Senat examinera le texte a partir de la semaine prochaine.",
    ],
    conclusion: "La navette parlementaire se poursuit jusqu'a la fin de l'annee.",
  }), { title: "Le budget 2027 adopte en premiere lecture", excerpt: "", content: "" });
  assert.ok(normalized);
  assert.match(normalized.content, /## Un vote serre/);
  assert.equal(hasMalformedStructuredContent({
    title: normalized.data.title,
    excerpt: normalized.data.excerpt,
    content: normalized.content,
    introduction: normalized.data.introduction,
    sections_json: normalized.sectionsJson,
    key_takeaways_json: JSON.stringify(normalized.data.keyTakeaways),
  }), false);
  assert.equal(hasMalformedStructuredContent({ title: "T", excerpt: "**gras**", content: "x", introduction: "i", sections_json: normalized.sectionsJson, key_takeaways_json: "[]" }), true);
});
