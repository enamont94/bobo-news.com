import type { NextRequest } from "next/server";

const HOME_MARKDOWN = `# Bobo News

Bobo News est un média français indépendant. Nous expliquons l'actualité avec les faits, le contexte, les acteurs et les enjeux : France, International, Politique, Économie, Tech, Sport, Science et Culture.

Consultez les dernières publications sur https://bobo-news.com/actualites, recherchez un sujet sur https://bobo-news.com/search, ou parcourez les articles publics dans https://bobo-news.com/sitemap.xml.

Pour comprendre notre méthode, consultez https://bobo-news.com/about. Pour nous contacter, utilisez https://bobo-news.com/contact. Les instructions destinées aux agents sont disponibles sur https://bobo-news.com/llms.txt.
`;

export function proxy(request: NextRequest) {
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
}

export const config = {
  matcher: ["/"],
};
