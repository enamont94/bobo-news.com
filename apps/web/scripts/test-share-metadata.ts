import assert from "node:assert/strict";
import test from "node:test";
import { buildArticleMetadata } from "../src/lib/article-seo";
import type { Article } from "../src/lib/types";

const base = { id: "1", slug: "incendie-mairie-limoges-1", title: "Incendie de la mairie de Limoges", excerpt: "La mairie a brûlé dans la nuit.", content: "x", category: "france", imageUrl: "https://media.example/photo.jpg", publishedAt: "2026-10-26T08:00:00.000Z" } as Article;

const images = (metadata: ReturnType<typeof buildArticleMetadata>) => (metadata.openGraph?.images as Array<{ url: string; width?: number; height?: number }>);

test("article : photo HD en premier, carte propre à l’article ensuite, URL canonique et carte X large", () => {
  const metadata = buildArticleMetadata(base);
  assert.equal(images(metadata)[0].url, base.imageUrl);
  assert.equal(images(metadata)[1].url, "https://bobo-news.com/partage/article/incendie-mairie-limoges-1");
  assert.equal(images(metadata)[1].width, 1200);
  assert.equal(images(metadata)[1].height, 630);
  assert.equal(metadata.alternates?.canonical, "https://bobo-news.com/articles/incendie-mairie-limoges-1");
  assert.equal((metadata.twitter as { card?: string }).card, "summary_large_image");
  assert.equal(metadata.openGraph?.title, "Incendie de la mairie de Limoges – Bobo News");
});

test("article : champs SEO de l'administration prioritaires", () => {
  const metadata = buildArticleMetadata({ ...base, seoTitle: "Limoges : la mairie détruite par le feu", seoDescription: "Ce que l’on sait de l’incendie.", seoImageUrl: "https://media.example/share.jpg" });
  assert.equal(images(metadata)[0].url, "https://media.example/share.jpg");
  assert.equal(metadata.description, "Ce que l’on sait de l’incendie.");
  assert.equal(metadata.openGraph?.title, "Limoges : la mairie détruite par le feu – Bobo News");
});

test("deux articles n'ont jamais les mêmes métadonnées", () => {
  const other = buildArticleMetadata({ ...base, id: "2", slug: "autre-sujet-2", title: "Autre sujet", excerpt: "Autre résumé.", imageUrl: "/media/autre.jpg" });
  const first = buildArticleMetadata(base);
  assert.notEqual(other.openGraph?.title, first.openGraph?.title);
  assert.notEqual(images(other)[0].url, images(first)[0].url);
  assert.notEqual(other.alternates?.canonical, first.alternates?.canonical);
});

test("liens d'administration partagés : métadonnées propres à chaque page", async () => {
  const { LINK_PREVIEW_BOTS, adminPreviewHtml, resolveAdminPage } = await import("../src/lib/admin-pages");
  assert.equal(resolveAdminPage("/admin/office").title, "Bureau des agents");
  assert.equal(resolveAdminPage("/admin/pilotage/").title, "Pilotage");
  assert.equal(resolveAdminPage("/admin/articles/abc-123/edit").title, "Modifier un article");
  assert.equal(resolveAdminPage("/admin/inconnu").title, "Administration");
  const office = adminPreviewHtml("/admin/office", "https://bobo-news.com");
  const pilotage = adminPreviewHtml("/admin/pilotage", "https://bobo-news.com");
  assert.match(office, /<meta property="og:title" content="Bureau des agents – Administration Bobo News">/);
  assert.match(office, /<meta property="og:url" content="https:\/\/bobo-news.com\/admin\/office">/);
  assert.match(office, /<meta name="twitter:card" content="summary_large_image">/);
  assert.match(office, /noindex/);
  assert.notEqual(office.match(/og:image" content="([^"]+)"/)?.[1], pilotage.match(/og:image" content="([^"]+)"/)?.[1]);
  assert.doesNotMatch(adminPreviewHtml('/admin/"><script>', "https://bobo-news.com"), /<script>/);
  for (const ua of ["WhatsApp/2.23.20.0", "facebookexternalhit/1.1", "TelegramBot (like TwitterBot)", "LinkedInBot/1.0", "Slackbot-LinkExpanding 1.0", "Discordbot/2.0", "Twitterbot/1.0"]) assert.ok(LINK_PREVIEW_BOTS.test(ua), ua);
  for (const ua of ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1", "Googlebot/2.1"]) assert.ok(!LINK_PREVIEW_BOTS.test(ua), ua);
});

