import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

const HOME_MARKDOWN = `# Bobo News

Bobo News est un média français indépendant. Nous expliquons l'actualité avec les faits, le contexte, les acteurs et les enjeux : France, International, Politique, Économie, Tech, Sport, Science et Culture.

Consultez les dernières publications sur https://bobo-news.com/actualites, recherchez un sujet sur https://bobo-news.com/search, ou parcourez les articles publics dans https://bobo-news.com/sitemap.xml.

Pour comprendre notre méthode, consultez https://bobo-news.com/about. Pour nous contacter, utilisez https://bobo-news.com/contact. Les instructions destinées aux agents sont disponibles sur https://bobo-news.com/llms.txt.
`;

const knownSingleSegmentPaths = new Set([
  "actualites", "a-propos", "about", "contact", "confidentialite",
  "mentions-legales", "politique-confidentialite", "privacy", "search", "publicite", "podcasts",
  "france", "international", "tech", "sport", "politique", "science", "culture",
  "llms.txt", "agent-instructions.md", "robots.txt", "sitemap.xml",
  "admin",
]);

function notFoundResponse() {
  return new Response('<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Page introuvable - Bobo News</title></head><body style="font:16px system-ui;max-width:42rem;margin:10vh auto;padding:1.5rem"><p>404</p><h1>Page introuvable</h1><p>Cet article est introuvable ou n’est plus publié.</p><a href="/search">Rechercher un article</a> · <a href="/">Accueil</a></body></html>', {
    status: 404,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.hostname.toLowerCase() === "www.bobo-news.com") {
    const canonical = request.nextUrl.clone();
    canonical.hostname = "bobo-news.com";
    return NextResponse.redirect(canonical, 308);
  }
  const path = request.nextUrl.pathname;
  if (path === "/politique-confidentialite") {
    return NextResponse.redirect(new URL("/privacy", request.url), 308);
  }
  const categoryAlias = path.match(/^\/categories\/(france|international|tech|sport|politique|science|culture)\/?$/);
  if (categoryAlias) {
    const canonical = request.nextUrl.clone();
    canonical.pathname = `/${categoryAlias[1]}`;
    return NextResponse.redirect(canonical, 308);
  }
  if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/")) {
    const secret = process.env.ADMIN_PASSWORD;
    const user = process.env.ADMIN_USER ?? "admin";
    if (!secret) {
      return new Response("Administration indisponible : identifiants non configurés.", { status: 503 });
    }
    const authorization = request.headers.get("authorization");
    const expected = `Basic ${btoa(`${user}:${secret}`)}`;
    if (!authorization || !(await equalCredentials(authorization, expected))) {
      return new Response("Authentification requise.", {
        status: 401,
        headers: { "WWW-Authenticate": 'Basic realm="Bobo News Admin", charset="UTF-8"', "Cache-Control": "no-store" },
      });
    }
    if (!/^(GET|HEAD|OPTIONS)$/i.test(request.method)) {
      const origin = request.headers.get("origin");
      if (origin && new URL(origin).host !== request.nextUrl.host) {
        return new Response("Origine non autorisée.", { status: 403 });
      }
    }
  }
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

      // Resolve absence before React starts streaming so the HTTP status is 404.
      if (segments[0] === "articles") {
        try {
          const baseUrl = (process.env.BOBONEWS_API_URL ?? process.env.NEXT_PUBLIC_BOBONEWS_API_URL ?? "https://bobonews-automation.nessimrami123.workers.dev").replace(/\/$/, "");
          const upstream = await fetch(`${baseUrl}/articles/${encodeURIComponent(segments[1] ?? "")}`, {
            signal: AbortSignal.timeout(5000),
          });
          if (upstream.status === 404) return notFoundResponse();
          if (!upstream.ok) return new Response("Service articles momentanément indisponible.", { status: 502, headers: { "cache-control": "no-store" } });
        } catch {
          return new Response("Service articles momentanément indisponible.", { status: 503, headers: { "cache-control": "no-store" } });
        }
      }
    }
  }
}

async function equalCredentials(actual: string, expected: string) {
  const encoder = new TextEncoder();
  const [actualHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(actual)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const a = new Uint8Array(actualHash);
  const b = new Uint8Array(expectedHash);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

export const config = {
  matcher: ["/:path*"],
};
