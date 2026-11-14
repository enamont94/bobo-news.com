// Vérifie l'absence de débordement horizontal de 320 à 1440 px.
// Usage : BASE_URL=http://localhost:3100 ADMIN_PASSWORD=... node scripts/test-responsive.mjs
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const widths = [320, 375, 414, 768, 1024, 1280, 1440];
const pages = ["/", "/actualites", "/france", "/articles/apercu-0", "/reportages", "/podcasts", "/a-propos", "/search?q=france", "/admin-login"];
const adminPages = ["/admin", "/admin/articles", "/admin/pilotage"];

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const failures = [];
async function check(context, path) {
  for (const width of widths) {
    const page = await context.newPage();
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto(base + path, { waitUntil: "networkidle", timeout: 120_000 }).catch((error) => ({ status: () => String(error) }));
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      const wide = [...document.querySelectorAll("body *")].filter((el) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return rect.width > 0 && rect.right > doc.clientWidth + 1 && style.position !== "fixed" && !el.closest("[class*='overflow-x'], .overflow-x-auto, [data-scroll-x]");
      }).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 2).join(".")}`);
      return { scroll: doc.scrollWidth, client: doc.clientWidth, wide };
    });
    if (overflow.scroll > overflow.client + 1) failures.push(`${path} @${width}px : ${overflow.scroll} > ${overflow.client} (${overflow.wide.join(", ")}) [HTTP ${response?.status?.()}]`);
    await page.close();
  }
}
const publicContext = await browser.newContext();
for (const path of pages) await check(publicContext, path);
if (process.env.ADMIN_PASSWORD) {
  const admin = await browser.newContext();
  const page = await admin.newPage();
  await page.goto(`${base}/admin-login`, { waitUntil: "networkidle" });
  await page.fill("input[type=password]", process.env.ADMIN_PASSWORD);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(3000);
  await page.close();
  for (const path of adminPages) await check(admin, path);
}
await browser.close();
if (failures.length) { console.error(`Débordements :\n${failures.join("\n")}`); process.exit(1); }
console.log(`OK : ${pages.length + (process.env.ADMIN_PASSWORD ? adminPages.length : 0)} pages × ${widths.length} largeurs sans débordement horizontal`);
