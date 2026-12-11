import assert from "node:assert/strict";
import test from "node:test";
import { BRAND_CATEGORY_BADGES, BRAND_LOGO_BADGE } from "../src/media/brand-assets.generated";
import { BRAND_LAYOUT, BRAND_WIDTH, brandCategorySlug } from "../src/media/brand-layout";

test("rubrique → pastille, casse et accents indifférents, repli « Actualité »", () => {
  assert.equal(brandCategorySlug("International"), "international");
  assert.equal(brandCategorySlug("france"), "france");
  assert.equal(brandCategorySlug("Économie"), "economie");
  assert.equal(brandCategorySlug("Technologie"), "tech");
  assert.equal(brandCategorySlug(null), "actualite");
  assert.equal(brandCategorySlug("Inconnue"), "actualite");
  for (const slug of ["france", "international", "politique", "tech", "sport", "science", "culture", "actualite"]) assert.ok(BRAND_CATEGORY_BADGES[slug], slug);
});

test("logo et rubrique aux deux extrémités sans se chevaucher", () => {
  const widest = Math.max(...Object.values(BRAND_CATEGORY_BADGES).map((badge) => badge.width));
  const logoRight = BRAND_LAYOUT.logoLeft + BRAND_LOGO_BADGE.width;
  const categoryLeft = BRAND_WIDTH - BRAND_LAYOUT.categoryRight - widest;
  assert.ok(categoryLeft - logoRight > 200, `écart ${categoryLeft - logoRight}px`);
  assert.ok(BRAND_LOGO_BADGE.png.startsWith("iVBOR"));
});
