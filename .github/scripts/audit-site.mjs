// Audit visuel et éditorial de bobo-news.com (mobile + ordinateur).
// Écrit les captures dans ./captures et imprime le rapport dans le journal.
import { chromium } from "playwright";
import fs from "node:fs";

const SITE = process.env.SITE ?? "https://bobo-news.com";
const W = process.env.W ?? "https://bobonews-automation.nessimrami123.workers.dev";
const N = Number(process.env.ARTICLES ?? 8);
fs.mkdirSync("captures", { recursive: true });

const list = await (await fetch(`${W}/articles?summary=1&limit=40`)).json();
const articles = (Array.isArray(list) ? list : list.articles ?? []);
const slugs = articles.slice(0, N).map((a) => a.slug);
const categories = [...new Set(articles.map((a) => a.category).filter(Boolean))];
console.log("Catégories vues :", categories.join(", "));

const pages = ["/", "/actualites", "/podcasts", "/international", "/search?q=France", `/articles/${slugs[0]}`, `/articles/${slugs[1]}`, "/a-propos", "/contact"];
const viewports = { mobile: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } };

const browser = await chromium.launch();
for (const [vpName, viewport] of Object.entries(viewports)) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, userAgent: "Mozilla/5.0 (BoboNews audit)" });
  for (const path of pages) {
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    const res = await page.goto(SITE + path, { waitUntil: "networkidle", timeout: 60000 }).catch((e) => ({ status: () => e.message }));
    await page.waitForTimeout(800);
    const report = await page.evaluate(() => {
      const lum = (c) => {
        const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null;
        const [r, g, b, a = 1] = m[1].split(",").map(Number); if (a < 0.6) return null;
        const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const vw = innerWidth;
      const dark = [];
      for (const el of document.querySelectorAll("body *")) {
        const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
        if (r.width * r.height < vw * 160 || cs.display === "none" || cs.visibility === "hidden") continue;
        const l = lum(cs.backgroundColor);
        if (l !== null && l < 0.06) dark.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 3).join(".")} ${cs.backgroundColor} ${Math.round(r.width)}x${Math.round(r.height)}`);
        if (cs.backgroundImage.includes("gradient") && /rgb\((\d{1,2}), (\d{1,2}), (\d{1,2})\)/.test(cs.backgroundImage)) dark.push(`dégradé sombre ${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 3).join(".")}`);
      }
      const wide = [...document.querySelectorAll("body *")].filter((el) => el.getBoundingClientRect().right > vw + 2 && getComputedStyle(el).position !== "fixed").slice(0, 5)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").slice(0, 2).join(".")} right=${Math.round(el.getBoundingClientRect().right)}`);
      const small = [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.height < 32 && r.width < 32); }).length;
      return { scroll: document.documentElement.scrollWidth, vw, dark: [...new Set(dark)].slice(0, 12), wide, small, title: document.title,
        og: !!document.querySelector('meta[property="og:image"]'), follow: document.querySelectorAll(".follow-links a, [data-social-follow] a").length,
        share: [...document.querySelectorAll("a[href]")].map((a) => a.href).filter((h) => /sharer|intent\/|sharing|wa\.me/.test(h)).length };
    });
    const file = `captures/${vpName}${path.replace(/[^a-z0-9]+/gi, "-").slice(0, 60) || "-accueil"}.jpg`;
    await page.screenshot({ path: file, fullPage: true, type: "jpeg", quality: 55, clip: undefined }).catch(() => {});
    console.log(`\n[${vpName}] ${path} → ${typeof res?.status === "function" ? res.status() : "?"} | ${report.title}`);
    console.log(`  débordement horizontal : ${report.scroll > report.vw + 1 ? `OUI (${report.scroll}px)` : "non"} ${report.wide.join(" ; ")}`);
    console.log(`  zones sombres : ${report.dark.length ? "\n    - " + report.dark.join("\n    - ") : "aucune"}`);
    console.log(`  cibles tactiles < 32px : ${report.small} | og:image ${report.og} | liens réseaux ${report.follow} | boutons partage ${report.share}`);
    if (errors.length) console.log(`  erreurs JS : ${[...new Set(errors)].slice(0, 5).join(" | ")}`);
    await page.close();
  }
  await ctx.close();
}

// Texte des articles tel qu'affiché, pour relecture éditoriale.
const ctx = await browser.newContext();
const page = await ctx.newPage();
for (const slug of slugs) {
  await page.goto(`${SITE}/articles/${slug}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  const t = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const chapo = h1?.nextElementSibling?.tagName === "P" ? h1.nextElementSibling : null;
    const body = [...document.querySelectorAll(".prose-news h2, .prose-news h3, .prose-news p, .prose-news li, .prose-news blockquote")];
    const blocks = [chapo, ...body].filter(Boolean)
      .map((el) => `${el.tagName === "P" ? "" : "<" + el.tagName.toLowerCase() + "> "}${el.textContent.trim()}`);
    return { h1: h1?.textContent?.trim(), blocks, src: document.querySelector(".article-sources")?.textContent?.trim() };
  });
  console.log(`\n==== ${slug}\n# ${t.h1}\n${t.blocks.join("\n")}\n[${t.src ?? "pas de sources"}]`);
}
// Liens internes de l'accueil.
await page.goto(SITE, { waitUntil: "domcontentloaded" });
const links = [...new Set(await page.$$eval("a[href]", (as) => as.map((a) => a.href).filter((h) => h.startsWith(location.origin))))];
let broken = 0;
for (const href of links) {
  const r = await fetch(href, { redirect: "manual" }).catch(() => null);
  if (!r || r.status >= 400) { broken++; console.log(`LIEN CASSÉ ${r?.status} ${href}`); }
}
console.log(`\nLiens internes de l'accueil vérifiés : ${links.length}, cassés : ${broken}`);
await browser.close();
