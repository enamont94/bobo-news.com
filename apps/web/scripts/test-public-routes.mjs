import assert from "node:assert/strict";
import { test } from "node:test";

const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";

async function page(path) {
  const response = await fetch(new URL(path, base), { redirect: "manual" });
  return { response, body: await response.text() };
}

test("homepage and category render article links", async () => {
  for (const path of ["/", "/france"]) {
    const { response, body } = await page(path);
    assert.equal(response.status, 200, path);
    assert.match(body, /href="\/articles\/[a-z0-9-]+"/);
  }
});

test("listed articles render and unknown articles return a real 404", async () => {
  const { body } = await page("/");
  const slugs = [...new Set([...body.matchAll(/href="\/articles\/([a-z0-9-]+)"/g)].map(match => match[1]))].slice(0, 5);
  assert.ok(slugs.length > 0);
  for (const slug of slugs) {
    const { response } = await page(`/articles/${slug}`);
    assert.equal(response.status, 200, slug);
  }
  const { response, body: missing } = await page("/articles/article-inexistant-999999999");
  assert.equal(response.status, 404);
  assert.match(missing, /Page introuvable/);
});

test("search handles matches and empty results", async () => {
  for (const query of ["France", "motinexistant999999999"]) {
    const { response, body } = await page(`/search?q=${query}`);
    assert.equal(response.status, 200);
    assert.match(body, /Recherche/);
  }
});

test("category pagination and aliases are consistent", async () => {
  const first = await page("/france");
  if (first.body.includes("Page 1 sur")) {
    const { response, body } = await page("/france?page=2");
    assert.equal(response.status, 200);
    assert.match(body, /Page 2 sur/);
  }
  for (const [path, destination, status] of [["/categories/france", "/france", 301], ["/politique-confidentialite", "/privacy", 308]]) {
    const { response: alias } = await page(path);
    assert.equal(alias.status, status, path);
    assert.equal(new URL(alias.headers.get("location"), base).pathname, destination);
  }
});

test("sitemap article entries resolve", async () => {
  const { response, body } = await page("/sitemap.xml");
  assert.equal(response.status, 200);
  const urls = [...body.matchAll(/<loc>(https:\/\/bobo-news\.com\/articles\/[a-z0-9-]+)<\/loc>/g)].map(match => match[1]);
  assert.ok(urls.length > 0);
  for (const url of urls.slice(0, 5)) {
    const path = new URL(url).pathname;
    const { response: article } = await page(path);
    assert.equal(article.status, 200, path);
  }
});
