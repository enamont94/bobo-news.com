import { test } from "node:test";
import assert from "node:assert/strict";
import { ADVERTISE_REQUEST_EMAIL_TO, buildAdvertiseEmail, parseAdvertiseRequest, sendAdvertiseEmail } from "../src/advertise-request";

const valid = { name: "Jeanne Martin", company: "Atelier J", email: "jeanne@example.com", message: "Bannière d'accueil en janvier, merci." };

test("formulaire publicité : champs obligatoires", () => {
  assert.equal(parseAdvertiseRequest({ ...valid, name: " " }).ok, false);
  assert.equal(parseAdvertiseRequest({ ...valid, email: "pas-un-email" }).ok, false);
  assert.equal(parseAdvertiseRequest({ ...valid, message: "court" }).ok, false);
  const parsed = parseAdvertiseRequest({ ...valid, phone: 42, website: "  https://atelier.example  " });
  assert.ok(parsed.ok);
  if (parsed.ok) {
    assert.equal(parsed.value.phone, "");
    assert.equal(parsed.value.website, "https://atelier.example");
  }
});

test("formulaire publicité : e-mail envoyé à la gestion, réponse au demandeur", async () => {
  const parsed = parseAdvertiseRequest(valid);
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  assert.match(buildAdvertiseEmail(parsed.value).subject, /Atelier J/);
  let sentBody: Record<string, unknown> = {};
  const fetcher = (async (_url: string, init: RequestInit) => {
    sentBody = JSON.parse(String(init.body));
    return new Response("{}", { status: 200 });
  }) as unknown as typeof fetch;
  const result = await sendAdvertiseEmail({ DB: {} as D1Database, RESEND_API_KEY: "test" }, parsed.value, fetcher);
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(sentBody.to, [ADVERTISE_REQUEST_EMAIL_TO]);
  assert.equal(ADVERTISE_REQUEST_EMAIL_TO, "bobonews.gestion@gmail.com");
  assert.equal(sentBody.reply_to, "jeanne@example.com");
  assert.match(String(sentBody.text), /Bannière d'accueil/);
});

test("formulaire publicité : sans clé Resend, échec explicite", async () => {
  const parsed = parseAdvertiseRequest(valid);
  if (!parsed.ok) return;
  const result = await sendAdvertiseEmail({ DB: {} as D1Database }, parsed.value);
  assert.equal(result.ok, false);
});
