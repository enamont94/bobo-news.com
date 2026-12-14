import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORY_IDS } from "@bobo/categories";
import { mergeSettings, publicPayload } from "../src/categories";

test("réglages d'administration fusionnés au registre, jamais de catégorie hors registre", () => {
  const list = mergeSettings([
    { id: "sport", label: null, is_active: 1, display_order: 1, daily_target: 5, extra_keywords: JSON.stringify(["Pétanque"]), subcategories_json: null },
    { id: "lifestyle", label: null, is_active: 0, display_order: null, daily_target: null, extra_keywords: null, subcategories_json: JSON.stringify([{ id: "mode", label: "Mode", keywords: ["Défilé"] }]) },
    { id: "tech", label: "Tech", is_active: 1, display_order: 3, daily_target: 2, extra_keywords: null, subcategories_json: null },
  ]);
  assert.deepEqual(list.map((c) => c.id).sort(), [...CATEGORY_IDS].sort());
  const sport = list.find((c) => c.id === "sport")!;
  assert.equal(sport.dailyTarget, 5);
  assert.deepEqual(sport.extraKeywords, ["petanque"]);
  const life = list.find((c) => c.id === "lifestyle")!;
  assert.equal(life.active, false);
  assert.deepEqual(life.subcategories, [{ id: "mode", label: "Mode", keywords: ["defile"] }]);
  // Ligne inconnue (« tech ») ignorée : aucune catégorie créée hors registre.
  assert.ok(!list.some((c) => (c.id as string) === "tech"));
});

test("charge utile publique : 15 catégories, champs complets, même forme pour tous les clients", () => {
  const p = publicPayload(mergeSettings([]));
  assert.equal(p.categories.length, 15);
  for (const c of p.categories) {
    assert.ok(c.id && c.slug === c.id && c.label && c.color.startsWith("#") && c.icon && c.hashtags.length && Array.isArray(c.subcategories));
  }
  assert.equal(new Set(p.categories.map((c) => c.order)).size, 15);
});
