import assert from "node:assert/strict";
import test from "node:test";
import { editorialPreflight, buildReviewPrompt, formatReviewNotes, parseReviewResponse } from "../src/content/editorial-review.ts";

test("approuve un article cohérent", () => {
  const result = parseReviewResponse(JSON.stringify({
    verdict: "approve",
    score: 88,
    temporal_ok: true,
    factual_ok: true,
    category_ok: true,
    issues: [{ type: "style", severity: "minor", detail: "Une répétition dans l'introduction." }],
    summary: "Article fidèle aux sources.",
  }));
  assert.ok(result);
  assert.equal(result.approved, true);
  assert.equal(result.issues.length, 1);
});

test("rejette dès qu'un problème bloquant est signalé, même avec verdict approve", () => {
  const result = parseReviewResponse(`Voici mon avis :\n\`\`\`json\n${JSON.stringify({
    verdict: "approve",
    score: 90,
    temporal_ok: true,
    factual_ok: true,
    category_ok: true,
    issues: [{ type: "temporal", severity: "blocking", detail: "Le match de samedi dernier est présenté comme à venir." }],
  })}\n\`\`\``);
  assert.ok(result);
  assert.equal(result.approved, false);
  assert.match(formatReviewNotes(result), /blocking\/temporal/);
});

test("rejette si la cohérence temporelle est fausse ou le score trop bas", () => {
  assert.equal(parseReviewResponse(JSON.stringify({...valid, temporal_ok: false}))?.approved, false);
  assert.equal(parseReviewResponse(JSON.stringify({...valid, score: 40}))?.approved, false);
});

test("renvoie null pour une réponse inexploitable (la publication doit être différée)", () => {
  assert.equal(parseReviewResponse("Je ne peux pas répondre."), null);
  assert.equal(parseReviewResponse('{"verdict":"peut-être"}'), null);
  assert.equal(parseReviewResponse('{"verdict": "approve", '), null);
});

test("le prompt contient la date du jour et les dates des sources", () => {
  const prompt = buildReviewPrompt({
    title: "Titre",
    content: "Texte",
    category: "Sport",
    todayIso: "2026-10-16",
    sources: [{ title: "Source A", publishedAt: "2026-10-15 20:00:00", sourceName: "AFP" }],
  });
  assert.match(prompt, /DATE DU JOUR : 2026-10-16/);
  assert.match(prompt, /publiée le 2026-10-15 20:00:00/);
});


const valid = { verdict: "approve", score: 90, temporal_ok: true, factual_ok: true, category_ok: true, issues: [] };
test("validation stricte : categorie, seuil et reponses incompletes", () => {
  for (const patch of [{category_ok: false}, {score: 84}, {factual_ok: null}, {issues: [{severity: "unknown", detail: "x"}]}, {score: "99"}]) {
    assert.notEqual(parseReviewResponse(JSON.stringify({...valid, ...patch}))?.approved, true);
  }
  assert.equal(parseReviewResponse(JSON.stringify(valid))?.approved, true);
});
test("bloque Numerama comme titre ou sujet, y compris casse et HTML", () => {
  const input = { title: "Numerama", content: "Texte documente", sources: [{title: "Annonce", excerpt: "Faits disponibles", sourceName: "Numerama"}] };
  for (const title of ["Numerama", "NUMERAMA : toute l’actualite", "<b>Numerama</b>"]) assert.ok(editorialPreflight({...input, title}));
  assert.equal(editorialPreflight({...input, title: "Un satellite europeen rejoint son orbite"}), null);
  assert.ok(editorialPreflight({...input, title: "Annonce", sources: []}));
  assert.ok(editorialPreflight({...input, title: "Abonnez-vous a notre newsletter"}));
});
