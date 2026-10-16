import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE_SECONDS, createAdminSessionToken, safeAdminRedirect, timingSafeEqual } from "@/lib/admin-session";

const NO_INDEX = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const secret = process.env.ADMIN_PASSWORD;
  const form = await request.formData().catch(() => undefined);
  const password = String(form?.get("password") ?? "");
  const next = safeAdminRedirect(String(form?.get("next") ?? ""));

  if (!secret) {
    return new NextResponse("Administration indisponible : ADMIN_PASSWORD n'est pas configuré.", { status: 503, headers: NO_INDEX });
  }

  if (!password || !(await timingSafeEqual(password, secret))) {
    // Ralentit les tentatives de mot de passe par force brute.
    await new Promise((resolve) => setTimeout(resolve, 900));
    const retry = new URL("/admin-login", request.url);
    retry.searchParams.set("error", "1");
    retry.searchParams.set("next", next);
    return NextResponse.redirect(retry, { status: 303, headers: NO_INDEX });
  }

  const response = NextResponse.redirect(new URL(next, request.url), { status: 303, headers: NO_INDEX });
  response.cookies.set(ADMIN_SESSION_COOKIE, await createAdminSessionToken(secret), {
    httpOnly: true,
    secure: new URL(request.url).protocol === "https:",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
