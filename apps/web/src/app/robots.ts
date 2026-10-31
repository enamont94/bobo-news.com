import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin-login", "/redaction", "/api/"],
      },
      {
        // Robots d'aperçu de lien : ils lisent seulement le titre et la
        // description d'une page d'administration partagée (voir proxy.ts).
        userAgent: ["Twitterbot", "facebookexternalhit", "LinkedInBot", "Slackbot", "Discordbot", "TelegramBot", "WhatsApp", "Pinterestbot"],
        allow: ["/", "/admin"],
        disallow: ["/admin-login", "/redaction", "/api/"],
      },
      {
        userAgent: ["ChatGPT-User", "ClaudeBot", "Google-Extended", "DeepSeekBot"],
        allow: "/",
        disallow: ["/admin", "/admin-login", "/redaction", "/api/"],
      },
    ],
    sitemap: "https://bobo-news.com/sitemap.xml",
  };
}
