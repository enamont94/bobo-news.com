import assert from "node:assert/strict";
import test from "node:test";
import { buildMediaQuery, normalizeMediaQuery, hashMediaQuery } from "../src/media/media-query.ts";
import { isBlockedImageHost } from "../src/media/remote-image.ts";

test("construit une requête courte et retire les mots vides", async () => {
  const query = buildMediaQuery("Le conseil municipal adopte le budget de la ville", "France");
  assert.equal(query, "conseil municipal adopte budget ville france");
  assert.equal(normalizeMediaQuery("Assemblée générale ONU"), normalizeMediaQuery("ONU assemblee generale"));
  assert.equal((await hashMediaQuery(query)).length, 64);
});

test("bloque les hôtes SSRF connus", () => {
  assert.equal(isBlockedImageHost("localhost"), true);
  assert.equal(isBlockedImageHost("127.0.0.1"), true);
  assert.equal(isBlockedImageHost("192.168.1.4"), true);
  assert.equal(isBlockedImageHost("cdn.example.com"), false);
});
