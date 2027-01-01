import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveWorkerUrl } from "../src/lib/server/worker-url";

test("priorité du serveur et compatibilité des deux alias publics", () => {
  const legacy = { VITE_BOBONEWS_API_URL: "https://legacy.example/" };
  const shared = { ...legacy, NEXT_PUBLIC_BOBONEWS_API_URL: "https://public.example/api/" };
  assert.equal(resolveWorkerUrl(legacy), "https://legacy.example");
  assert.equal(resolveWorkerUrl(shared), "https://public.example/api");
  assert.equal(resolveWorkerUrl({ ...shared, BOBONEWS_API_URL: "http://127.0.0.1:8787" }), "http://127.0.0.1:8787");
});

test("une erreur de configuration ne divulgue jamais la saisie", () => {
  for (const raw of ["invalid", "https://user:dummy@example.org", "https://example.org/?x=dummy",
    "http://example.org", "file:///tmp/test", "https://example.org/#dummy"]) {
    assert.throws(() => resolveWorkerUrl({ BOBONEWS_API_URL: raw }), /^Error: URL du Worker (invalide|non autorisée)$/);
  }
});
