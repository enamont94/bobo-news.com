import assert from "node:assert/strict";
import test from "node:test";
import { isPressDomain, isBlockedDomain } from "../src/media/image-search";

test("les images de médias concurrents sont exclues, les archives libres acceptées", () => {
  for (const h of ["upload.wikimedia.org","commons.wikimedia.org","live.staticflickr.com","images.unsplash.com","cdn.example-mairie.fr","www.elysee.fr"]) assert.equal(isBlockedDomain(h), false, h);
  for (const h of ["img.lemonde.fr","s.france24.com","www.lequipe.fr","media.lesechos.com","i.lefigaro.fr","static.actu.fr","www.ouest-france.fr","cdn.reuters.com","news.yahoo.com"]) assert.equal(isPressDomain(h)||isBlockedDomain(h), true, h);
});
