import assert from "node:assert/strict";
import test from "node:test";
import {
  capabilities,
  captionFor,
  handleFromUrl,
  hashtags,
  isValidAccountUrl,
  linkedinVersion,
  oauth1Header,
  taggedArticleUrl,
  type SocialArticle,
} from "../src/social";

const article: SocialArticle = {
  slug: "budget-2027",
  title: "Le budget 2027 adopté à l'Assemblée",
  excerpt: "Après trois semaines de débats, les députés ont voté le texte.",
  category: "Politique",
  imageUrl: null,
  tags: ["Assemblée nationale", "budget"],
  publishedAt: "2026-11-15T08:00:00.000Z",
};

test("adresses de comptes : https, bon domaine, chemin obligatoire", () => {
  assert.equal(isValidAccountUrl("facebook", "https://www.facebook.com/bobonews"), true);
  assert.equal(isValidAccountUrl("facebook", "http://www.facebook.com/bobonews"), false, "http refusé");
  assert.equal(isValidAccountUrl("facebook", "https://www.facebook.com/"), false, "profil manquant");
  assert.equal(isValidAccountUrl("facebook", "https://facebook.com.evil.fr/bobonews"), false, "faux domaine");
  assert.equal(isValidAccountUrl("x", "https://twitter.com/bobonews"), true);
  assert.equal(isValidAccountUrl("bluesky", "https://bsky.app/profile/bobonews.bsky.social"), true);
  assert.equal(isValidAccountUrl("telegram", "https://t.me/bobonews"), true);
  assert.equal(isValidAccountUrl("threads", "https://www.threads.net/@bobonews"), true);
  assert.equal(isValidAccountUrl("instagram", 42), false);
});

test("identifiant lu dans l'adresse", () => {
  assert.equal(handleFromUrl("bluesky", "https://bsky.app/profile/bobonews.bsky.social"), "bobonews.bsky.social");
  assert.equal(handleFromUrl("youtube", "https://www.youtube.com/@bobonews"), "@bobonews");
  assert.equal(handleFromUrl("youtube", "https://www.youtube.com/channel/UC123"), "UC123");
  assert.equal(handleFromUrl("youtube", "https://www.youtube.com/watch?v=1"), null);
  assert.equal(handleFromUrl("telegram", "https://t.me/bobonews"), "@bobonews");
  assert.equal(handleFromUrl("instagram", "https://www.instagram.com/bobonews/"), "bobonews");
});

test("connexions : selon les secrets du Worker", () => {
  const db = {} as D1Database;
  assert.deepEqual(
    { ...capabilities({ DB: db }, "telegram"), missing: undefined },
    { canStats: false, canPublish: false, publishSupported: true, statsSupported: true, studio: false, missing: undefined },
  );
  // Facebook, Instagram, TikTok et X : publication confiée au Studio (pas de doublon).
  for (const platform of ["facebook", "instagram", "tiktok", "x"] as const) {
    const caps = capabilities({ DB: db, FACEBOOK_PAGE_ID: "1", FACEBOOK_PAGE_TOKEN: "t", INSTAGRAM_USER_ID: "1", X_API_KEY: "k", X_API_SECRET: "s", X_ACCESS_TOKEN: "t", X_ACCESS_SECRET: "s" }, platform);
    assert.equal(caps.studio, true, platform);
    assert.equal(caps.canPublish, false, platform);
    assert.equal(caps.publishSupported, false, platform);
  }
  // Instagram : le jeton de la Page suffit pour les statistiques.
  assert.equal(capabilities({ DB: db, INSTAGRAM_USER_ID: "1", FACEBOOK_PAGE_TOKEN: "t" }, "instagram").canStats, true);
  // Bluesky : statistiques publiques dès que l'adresse est connue.
  assert.equal(capabilities({ DB: db }, "bluesky", "https://bsky.app/profile/bobonews.bsky.social").canStats, true);
  assert.equal(capabilities({ DB: db }, "bluesky").canStats, false);
  // Pas de publication automatique pour TikTok, YouTube, WhatsApp.
  assert.equal(capabilities({ DB: db }, "tiktok").publishSupported, false);
  assert.equal(capabilities({ DB: db }, "whatsapp").statsSupported, false);
  assert.deepEqual(capabilities({ DB: db, X_API_KEY: "k" }, "x").missing, ["X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET"]);
});

test("liens marqués et mots-dièse", () => {
  assert.equal(taggedArticleUrl("https://bobo-news.com", "budget-2027", "x"), "https://bobo-news.com/articles/budget-2027?utm_source=x&utm_medium=social&utm_campaign=auto");
  assert.deepEqual(hashtags(["Assemblée nationale", "budget"], "Politique"), ["#AssembleeNationale", "#Budget", "#Politique", "#BoboNews"]);
});

test("textes par réseau", () => {
  const link = "https://bobo-news.com/articles/budget-2027";
  const x = captionFor("x", { ...article, title: "a".repeat(400) }, link);
  assert.ok(x.endsWith(` ${link}`));
  assert.ok([...x.replace(` ${link}`, "")].length <= 256);
  assert.ok([...captionFor("bluesky", { ...article, title: "b".repeat(400) }, link)].length <= 300);
  assert.match(captionFor("telegram", { ...article, title: "A & <B>" }, link), /^<b>A &amp; &lt;B&gt;<\/b>/);
  assert.match(captionFor("instagram", article, link), /lien en bio/);
  assert.match(captionFor("linkedin", article, link), /#Politique/);
});

test("signature OAuth 1.0a (exemple de la documentation X)", async () => {
  // https://developer.x.com/en/docs/authentication/oauth-1-0a/creating-a-signature
  const header = await oauth1Header(
    "POST",
    "https://api.twitter.com/1.1/statuses/update.json?include_entities=true",
    { consumerKey: "xvz1evFS4wEEPTGEFPHBog", consumerSecret: "kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw", token: "370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb", tokenSecret: "LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE" },
    "kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg",
    "1318622958",
  );
  // La signature de la documentation inclut aussi le corps ; ici, seul le format est vérifié,
  // puis la signature est recalculée à la main.
  assert.match(header, /^OAuth oauth_consumer_key="xvz1evFS4wEEPTGEFPHBog", oauth_nonce="kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg", oauth_signature_method="HMAC-SHA1", oauth_timestamp="1318622958", oauth_token="370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb", oauth_version="1.0", oauth_signature="[^"]+"$/);
  const { createHmac } = await import("node:crypto");
  const params = "include_entities=true&oauth_consumer_key=xvz1evFS4wEEPTGEFPHBog&oauth_nonce=kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg&oauth_signature_method=HMAC-SHA1&oauth_timestamp=1318622958&oauth_token=370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb&oauth_version=1.0";
  const base = `POST&${encodeURIComponent("https://api.twitter.com/1.1/statuses/update.json")}&${encodeURIComponent(params)}`;
  const expected = createHmac("sha1", "kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw&LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE").update(base).digest("base64");
  assert.ok(header.includes(`oauth_signature="${encodeURIComponent(expected)}"`));
});

test("version de l'API LinkedIn : deux mois en arrière, ou forcée", () => {
  assert.equal(linkedinVersion({}, new Date("2026-11-15T00:00:00Z")), "202609");
  assert.equal(linkedinVersion({}, new Date("2026-01-10T00:00:00Z")), "202511");
  assert.equal(linkedinVersion({ LINKEDIN_API_VERSION: "202601" }), "202601");
});
