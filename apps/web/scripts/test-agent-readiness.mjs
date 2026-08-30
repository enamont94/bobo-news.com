const baseUrl = process.env.AGENT_TEST_URL ?? "http://localhost:3000";

async function check(path, init = {}) {
  const response = await fetch(new URL(path, baseUrl), init);
  return { response, body: await response.text() };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const missing = await check(`/agent-test-missing-${Date.now()}`);
assert(missing.response.status === 404, `Expected unknown path to return 404, got ${missing.response.status}`);
assert(missing.body.includes("sitemap") && missing.body.includes("llms"), "404 response must point agents to sitemap and llms.txt");

for (const path of ["/articles/not-an-existing-article", "/categories/not-an-existing-category"]) {
  const resource = await check(path);
  assert(resource.response.status === 404, `${path} must return 404, got ${resource.response.status}`);
}

const html = await check("/");
assert(html.response.status === 200, `Homepage returned ${html.response.status}`);
assert(/<h1[\s>]/i.test(html.body), "Homepage must contain an H1 in raw HTML");
assert(html.body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length >= 500, "Homepage must expose 500 characters of raw content");
assert(/<html[^>]+lang=["']fr["']/i.test(html.body), "Homepage must declare lang=fr");
assert(html.body.includes('rel="canonical"') && html.body.includes("https://bobo-news.com/"), "Homepage canonical is missing");
assert(html.body.includes('property="og:image"') && html.body.includes('property="og:type"'), "Homepage Open Graph metadata is incomplete");
assert(html.body.includes('"@type":"Organization"') && html.body.includes('"contactPoint"') && html.body.includes('"PostalAddress"'), "Organization JSON-LD is incomplete");

const bot = await check("/", { headers: { "user-agent": "ClaudeBot/1.0" } });
assert(bot.response.status === 200, `ClaudeBot was blocked with ${bot.response.status}`);

const markdown = await check("/", { headers: { accept: "text/markdown" } });
assert(markdown.response.status === 200, `Markdown request returned ${markdown.response.status}`);
assert((markdown.response.headers.get("content-type") ?? "").includes("text/markdown"), "Markdown request must return text/markdown");
assert((markdown.response.headers.get("vary") ?? "").toLowerCase().includes("accept"), "Markdown response must vary by Accept");
assert(markdown.body.length >= 500 && markdown.body.includes("# Bobo News"), "Markdown homepage is incomplete");

for (const path of ["/about", "/contact", "/privacy"]) {
  const page = await check(path);
  const text = page.body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  assert(page.response.status === 200, `${path} returned ${page.response.status}`);
  assert(text.length >= 500, `${path} must expose at least 500 characters of content`);
}

const llms = await check("/llms.txt");
assert(llms.response.status === 200 && llms.body.includes("Quand utiliser"), "llms.txt is missing agent guidance");

const robots = await check("/robots.txt");
assert(robots.response.status === 200 && robots.body.includes("ChatGPT-User") && robots.body.includes("ClaudeBot") && robots.body.includes("sitemap.xml"), "robots.txt agent rules are incomplete");

const sitemap = await check("/sitemap.xml");
assert(sitemap.response.status === 200 && sitemap.body.includes("https://bobo-news.com/about") && sitemap.body.includes("https://bobo-news.com/privacy"), "sitemap is missing trust pages");

console.log(`Agent readiness checks passed for ${baseUrl}`);
