// Navigation réelle du site (mobile et desktop) : accueil, rubrique, article, recherche.
// Usage : node scripts/browse-check.mjs <dossier-captures> [slug-article]
// Sortie : une ligne par page (OK/ÉCHEC), code de sortie 1 si une page échoue.
import { chromium, devices } from "playwright";

const SITE = process.env.SITE_URL ?? "https://bobo-news.com";
const out = process.argv[2] ?? "captures";
const slug = process.argv[3];
const pages = [
  ["accueil", "/"],
  ["rubrique", "/france"],
  ["recherche", "/search?q=france"],
  ...(slug ? [["article", `/articles/${slug}`]] : []),
];
const profiles = [
  ["mobile", { ...devices["iPhone 13"] }],
  ["desktop", { viewport: { width: 1366, height: 900 } }],
];

const browser = await chromium.launch();
let failures = 0;
for (const [profile, options] of profiles) {
  const context = await browser.newContext({ ...options, userAgent: `${options.userAgent ?? "Mozilla/5.0"} BoboNewsValidation` });
  const page = await context.newPage();
  for (const [label, path] of pages) {
    const started = Date.now();
    let status = 0;
    let detail = "";
    try {
      const response = await page.goto(`${SITE}${path}`, { waitUntil: "domcontentloaded", timeout: 45_000 });
      status = response?.status() ?? 0;
      await page.waitForTimeout(1500);
      const articleLinks = await page.locator('a[href*="/articles/"]').count();
      const images = await page.locator("img").evaluateAll((list) => list.filter((img) => img.complete && img.naturalWidth > 0).length);
      const heading = (await page.locator("h1").first().textContent({ timeout: 3000 }).catch(() => ""))?.trim().slice(0, 80);
      const ok = status === 200 && (label === "article" ? Boolean(heading) : articleLinks > 0);
      if (!ok) failures++;
      detail = `liens articles=${articleLinks} images chargées=${images} h1="${heading ?? ""}"`;
      await page.screenshot({ path: `${out}/${profile}-${label}.png`, fullPage: false });
      console.log(`${ok ? "OK    " : "ÉCHEC "} ${profile.padEnd(7)} ${label.padEnd(9)} ${status} ${Date.now() - started} ms ${detail}`);
    } catch (error) {
      failures++;
      console.log(`ÉCHEC  ${profile.padEnd(7)} ${label.padEnd(9)} ${status} ${String(error).slice(0, 160)}`);
    }
  }
  await context.close();
}
await browser.close();
process.exit(failures ? 1 : 0);
