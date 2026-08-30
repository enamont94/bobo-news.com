import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/api/", "/confidentialite/", "/mentions-legales/"],
      },
      {
        userAgent: ["ChatGPT-User", "ClaudeBot", "Google-Extended", "DeepSeekBot"],
        allow: "/",
        disallow: ["/admin/", "/api/"],
      },
    ],
    sitemap: "https://bobo-news.com/sitemap.xml",
  };
}
