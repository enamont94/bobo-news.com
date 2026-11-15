/**
 * Comptes des réseaux sociaux sur une vraie base SQLite (même moteur que D1) :
 * enregistrement, validation, masquage et liste publique.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { adminSaveSocialAccountHandler, adminSocialHandler, publicSocialAccountsHandler, type SocialEnv } from "../src/social";

/** Sous-ensemble de l'API D1 utilisé par le module, au-dessus de node:sqlite. */
function d1(db: DatabaseSync): D1Database {
  const prepare = (sql: string) => {
    let params: unknown[] = [];
    const statement = {
      bind(...values: unknown[]) {
        params = values.map((value) => (value === undefined ? null : value));
        return statement;
      },
      async run() {
        const result = db.prepare(sql).run(...(params as never[]));
        return { success: true, meta: { changes: Number(result.changes) } };
      },
      async all<T>() {
        return { results: db.prepare(sql).all(...(params as never[])) as T[] };
      },
      async first<T>() {
        return (db.prepare(sql).get(...(params as never[])) as T) ?? null;
      },
    };
    return statement;
  };
  return { prepare } as unknown as D1Database;
}

function call(env: SocialEnv, method: string, path: string, body?: unknown, params: Record<string, string> = {}, auth = true) {
  const url = new URL(`https://worker.test${path}`);
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (auth) headers.Authorization = "Bearer secret";
  const request = new Request(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { request, env, url, params };
}

test("comptes : enregistrement, validation, masquage et liste publique", async () => {
  const env: SocialEnv = { DB: d1(new DatabaseSync(":memory:")), ADMIN_SECRET: "secret" };
  const save = (platform: string, body: unknown) => adminSaveSocialAccountHandler(call(env, "PUT", `/admin/social/accounts/${platform}`, body, { platform }));

  assert.equal((await save("instagram", { url: "https://evil.example/bobo" })).status, 400);
  assert.equal((await save("inconnu", { url: "https://x.com/a" })).status, 404);
  assert.equal((await save("instagram", { url: "https://www.instagram.com/bobonews" })).status, 200);
  assert.equal((await save("x", { url: "https://x.com/bobonews" })).status, 200);
  // Masquer un compte ne perd pas son adresse.
  const hidden = (await (await save("x", { enabled: false })).json()) as { account: { url: string; enabled: boolean } };
  assert.deepEqual([hidden.account.url, hidden.account.enabled], ["https://x.com/bobonews", false]);

  const pub = (await (await publicSocialAccountsHandler(call(env, "GET", "/social/accounts"))).json()) as { accounts: Array<{ platform: string }>; configured: string[] };
  assert.deepEqual(pub.accounts.map((a) => a.platform), ["instagram"], "le compte masqué n'est pas public");
  assert.deepEqual(pub.configured.sort(), ["instagram", "x"]);

  // Effacer l'adresse retire le compte du site.
  await save("instagram", { url: "" });
  const after = (await (await publicSocialAccountsHandler(call(env, "GET", "/social/accounts"))).json()) as { accounts: unknown[] };
  assert.equal(after.accounts.length, 0);

  assert.equal((await adminSocialHandler(call(env, "GET", "/admin/social", undefined, {}, false))).status, 401);
  const admin = (await (await adminSocialHandler(call(env, "GET", "/admin/social"))).json()) as { accounts: Array<{ platform: string }> };
  assert.equal(admin.accounts.length, 10);
});
