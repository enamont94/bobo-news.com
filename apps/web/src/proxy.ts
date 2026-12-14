import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { CATEGORY_IDS, LEGACY_SLUG_REDIRECTS, resolveCategory } from "@bobo/categories";
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from "@/lib/admin-session";
import { LINK_PREVIEW_BOTS, adminPreviewHtml } from "@/lib/admin-pages";
import { WRITER_SESSION_COOKIE, verifyWriterSessionToken, writerSessionSecret } from "@/lib/writer-session";

const HOME_MARKDOWN = `# Bobo News

Bobo News est un média français indépendant. Nous expliquons l'actualité avec les faits, le contexte, les acteurs et les enjeux : France, International, Politique, Économie, Société, Faits divers, Justice, Sport, Culture, Divertissement, Technologie, Science, Santé, Environnement et Lifestyle.

Consultez les dernières publications sur https://bobo-news.com/actualites, recherchez un sujet sur https://bobo-news.com/search, ou parcourez les articles publics dans https://bobo-news.com/sitemap.xml.

Pour comprendre notre méthode, consultez https://bobo-news.com/about. Pour nous contacter, utilisez https://bobo-news.com/contact. Les instructions destinées aux agents sont disponibles sur https://bobo-news.com/llms.txt.
`;

const knownSingleSegmentPaths = new Set([
  "actualites", "a-propos", "about", "contact", "confidentialite",
  "mentions-legales", "politique-confidentialite", "privacy", "search", "publicite", "podcasts", "reportages",
  // Rubriques du registre officiel + anciens slugs redirigés.
  ...CATEGORY_IDS, ...Object.keys(LEGACY_SLUG_REDIRECTS),
  "llms.txt", "agent-instructions.md", "robots.txt", "sitemap.xml",
  "admin", "admin-login", "redaction",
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
  if (path === "/podcast" || path === "/podcast/") {
    return NextResponse.redirect(new URL("/podcasts", request.url), 308);
  }
  if (path === "/politique-confidentialite") {
    return NextResponse.redirect(new URL("/privacy", request.url), 308);
  }
  // /categories/<rubrique> et anciens slugs (/tech) → URL canonique /<slug officiel>, en 301.
  const categoryPath = path.match(/^\/(?:categories\/)?([a-z-]+)\/?$/);
  if (categoryPath && (path.startsWith("/categories/") || LEGACY_SLUG_REDIRECTS[categoryPath[1]])) {
    const target = resolveCategory(categoryPath[1]);
    if (target) {
      const canonical = request.nextUrl.clone();
      canonical.pathname = `/${target}`;
      return NextResponse.redirect(canonical, 301);
    }
  }
  if (path === "/admin-login") {
    // Page de connexion : jamais indexée, jamais mise en cache.
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  if (path === "/redaction" || path.startsWith("/redaction/") || path.startsWith("/api/writer/")) {
    // Espace rédacteur : session signée posée par /api/writer-login.
    const writer = await verifyWriterSessionToken(request.cookies.get(WRITER_SESSION_COOKIE)?.value, writerSessionSecret());
    if (!writer) {
      if (path.startsWith("/api/")) {
        return Response.json({ ok: false, error: "Session expirée, reconnectez-vous." }, { status: 401, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
      }
      return NextResponse.redirect(new URL("/admin-login?role=redacteur", request.url), 307);
    }
    if (!/^(GET|HEAD|OPTIONS)$/i.test(request.method)) {
      const origin = request.headers.get("origin");
      if (origin && new URL(origin).host !== request.nextUrl.host) {
        return new Response("Origine non autorisée.", { status: 403 });
      }
    }
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/")) {
    const secret = process.env.ADMIN_PASSWORD;
    if (!secret) {
      return new Response("Administration indisponible : ADMIN_PASSWORD n'est pas configuré.", { status: 503, headers: { "X-Robots-Tag": "noindex, nofollow" } });
    }
    // Accès par mot de passe seul : session signée posée par /api/admin-login.
    const authenticated = await verifyAdminSessionToken(request.cookies.get(ADMIN_SESSION_COOKIE)?.value, secret);
    if (!authenticated) {
      if (path.startsWith("/api/")) {
        return Response.json({ ok: false, error: "Session administrateur requise." }, { status: 401, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
      }
      // Lien d'administration partagé (WhatsApp, Slack, LinkedIn…) : le robot
      // d'aperçu reçoit le titre et la description de la page partagée, jamais
      // son contenu. Les personnes passent toujours par la connexion.
      if (/^(GET|HEAD)$/i.test(request.method) && LINK_PREVIEW_BOTS.test(request.headers.get("user-agent") ?? "")) {
        return new Response(adminPreviewHtml(path, request.nextUrl.origin), {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
        });
      }
      const login = new URL("/admin-login", request.url);
      login.searchParams.set("next", `${path}${request.nextUrl.search}`);
      return NextResponse.redirect(login, 307);
    }
    if (!/^(GET|HEAD|OPTIONS)$/i.test(request.method)) {
      const origin = request.headers.get("origin");
      if (origin && new URL(origin).host !== request.nextUrl.host) {
        return new Response("Origine non autorisée.", { status: 403 });
      }
    }
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "no-store");
    return response;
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
            signal: AbortSignal.timeout(2500),
          });
          if (upstream.status === 404) return notFoundResponse();
        } catch {
          // Worker lent ou injoignable : on laisse la page se rendre (elle gère
          // elle-même l'absence d'article) plutôt que d'afficher une erreur.
        }
      }
    }
  }
}


export const config = {
  matcher: ["/:path*"],
};
