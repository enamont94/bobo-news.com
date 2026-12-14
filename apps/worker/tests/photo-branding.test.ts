import { CATEGORY_IDS } from "@bobo/categories";
import assert from "node:assert/strict";
import test from "node:test";
import { BRAND_CATEGORY_BADGES, BRAND_LOGO_BADGE } from "../src/media/brand-assets.generated";
import { BRAND_LAYOUT, BRAND_WIDTH, brandCategorySlug } from "../src/media/brand-layout";

test("rubrique → pastille, casse et accents indifférents, repli « Actualité »", () => {
  assert.equal(brandCategorySlug("International"), "international");
  assert.equal(brandCategorySlug("france"), "france");
  assert.equal(brandCategorySlug("Économie"), "economie");
  assert.equal(brandCategorySlug("Technologie"), "technologie");
  assert.equal(brandCategorySlug("Tech"), "technologie");
  assert.equal(brandCategorySlug("Faits divers"), "faits-divers");
  assert.equal(brandCategorySlug(null), "actualite");
  assert.equal(brandCategorySlug("Inconnue"), "actualite");
  // Une pastille pour chaque catégorie du registre officiel.
  for (const slug of [...CATEGORY_IDS, "actualite"]) assert.ok(BRAND_CATEGORY_BADGES[slug], slug);
});

test("logo et rubrique aux deux extrémités sans se chevaucher", () => {
  const widest = Math.max(...Object.values(BRAND_CATEGORY_BADGES).map((badge) => badge.width));
  const logoRight = BRAND_LAYOUT.logoLeft + BRAND_LOGO_BADGE.width;
  const categoryLeft = BRAND_WIDTH - BRAND_LAYOUT.categoryRight - widest;
  assert.ok(categoryLeft - logoRight > 200, `écart ${categoryLeft - logoRight}px`);
  assert.ok(BRAND_LOGO_BADGE.png.startsWith("iVBOR"));
});
