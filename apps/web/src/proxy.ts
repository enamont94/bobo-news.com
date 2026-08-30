import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const HOME_MARKDOWN = `# Bobo News

Bobo News est un média français indépendant. Nous expliquons l'actualité avec les faits, le contexte, les acteurs et les enjeux : France, International, Politique, Économie, Tech, Sport, Science et Culture.

Consultez les dernières publications sur https://bobo-news.com/actualites, recherchez un sujet sur https://bobo-news.com/search, ou parcourez les articles publics dans https://bobo-news.com/sitemap.xml.

Pour comprendre notre méthode, consultez https://bobo-news.com/about. Pour nous contacter, utilisez https://bobo-news.com/contact. Les instructions destinées aux agents sont disponibles sur https://bobo-news.com/llms.txt.
`;

const knownSingleSegmentPaths = new Set([
  "actualites", "a-propos", "about", "contact", "confidentialite",
  "mentions-legales", "politique-confidentialite", "privacy", "search",
  "france", "international", "tech", "sport", "politique", "science", "culture",
  "llms.txt", "agent-instructions.md", "robots.txt", "sitemap.xml",
]);

function notFoundResponse() {
  return new Response("# 404 - Bobo News\n\nRessource introuvable. Consultez https://bobo-news.com/sitemap.xml ou https://bobo-news.com/llms.txt.\n", {
    status: 404,
    headers: { "content-type": "text/markdown; charset=utf-8", vary: "Accept, Accept-Encoding" },
  });
}

export async function proxy(request: NextRequest) {
  const acceptsMarkdown = request.headers.get("accept")?.toLowerCase().includes("text/markdown");
  if (request.method === "GET" && request.nextUrl.pathname === "/" && acceptsMarkdown) {
    return new Response(HOME_MARKDOWN, {
      status: 200,
      headers: {
        "content-type": "text/markdown; charset=utf-8",
        vary: "Accept, Accept-Encoding",
        "cache-control": "public, max-age=60",
      },
    });
  }

  if (request.method === "GET" && request.nextUrl.pathname === "/") {
    const response = NextResponse.next();
    response.headers.set("Vary", "Accept, Accept-Encoding");
    return response;
  }

  if (request.method === "GET") {
    const pathname = request.nextUrl.pathname;
    const segments = pathname.split("/").filter(Boolean);

    if (segments.length === 1 && !knownSingleSegmentPaths.has(segments[0] ?? "") && !segments[0]?.includes(".")) {
      return notFoundResponse();
    }

    if ((segments[0] === "categories" || segments[0] === "articles") && segments.length === 2) {
      if (segments[0] === "categories" && !knownSingleSegmentPaths.has(segments[1] ?? "")) {
        return notFoundResponse();
      }

      if (segments[0] === "articles") {
        try {
          const upstream = await fetch(`https://bobonews-automation.nessimrami123.workers.dev/articles/${encodeURIComponent(segments[1] ?? "")}`, { method: "GET" });
          if (upstream.status === 404) return notFoundResponse();
        } catch {
          // Let the application handle transient upstream failures.
        }
      }
    }
  }
}

export const config = {
  matcher: ["/:path*"],
};
