import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin-login", "/api/"],
      },
      {
        userAgent: ["ChatGPT-User", "ClaudeBot", "Google-Extended", "DeepSeekBot"],
        allow: "/",
        disallow: ["/admin", "/admin-login", "/api/"],
      },
    ],
    sitemap: "https://bobo-news.com/sitemap.xml",
  };
}
