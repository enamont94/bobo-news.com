import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";
import { WRITER_SESSION_COOKIE, WRITER_SESSION_MAX_AGE_SECONDS, createWriterSessionToken, writerSessionSecret } from "@/lib/writer-session";

const NO_INDEX = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const form = await request.formData().catch(() => undefined);
  const email = String(form?.get("email") ?? "").trim();
  const password = String(form?.get("password") ?? "");
  const secret = writerSessionSecret();
  const retry = new URL("/admin-login", request.url);
  retry.searchParams.set("role", "redacteur");

  if (!secret) {
    retry.searchParams.set("error", "config");
    return NextResponse.redirect(retry, { status: 303, headers: NO_INDEX });
  }

  const result = await callWorker<{ ok: boolean; writer?: { id: string; name: string; email: string } }>("/writers/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (!result.ok || !result.data?.writer) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    retry.searchParams.set("error", "1");
    if (email) retry.searchParams.set("email", email);
    return NextResponse.redirect(retry, { status: 303, headers: NO_INDEX });
  }

  const response = NextResponse.redirect(new URL("/redaction", request.url), { status: 303, headers: NO_INDEX });
  response.cookies.set(WRITER_SESSION_COOKIE, await createWriterSessionToken(result.data.writer, secret), {
    httpOnly: true,
    secure: new URL(request.url).protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: WRITER_SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
